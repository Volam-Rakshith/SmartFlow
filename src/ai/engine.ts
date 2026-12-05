// Local AI model manager. WebLLM is imported lazily so nothing is downloaded at startup; the model
// itself is only fetched when the user explicitly asks for it.

import { create } from 'zustand';
import type { MLCEngineInterface, ChatCompletionMessageParam } from '@mlc-ai/web-llm';
import { detectDevice } from './device';
import { modelById } from './models';
import { track } from '../evolve/stats';

export type AiStatus = 'idle' | 'loading' | 'ready' | 'generating' | 'error';

interface AiState {
  status: AiStatus;
  modelId: string | null;
  progress: number | null;
  progressText: string;
  startedAt: number | null;
  error: string | null;
  cached: Record<string, boolean>;
}

export const useAi = create<AiState>(() => ({ status: 'idle', modelId: null, progress: null, progressText: '', startedAt: null, error: null, cached: {} }));

let worker: Worker | null = null;
let engine: MLCEngineInterface | null = null;
let loadToken = 0;

async function lib() {
  return import('@mlc-ai/web-llm');
}

/** Picks the f16 or f32 build depending on GPU features. */
export async function resolveModelId(id: string): Promise<string> {
  const info = modelById(id);
  if (!info) return id;
  const d = await detectDevice();
  if (!d.shaderF16 && info.f32Id) return info.f32Id;
  return info.id;
}

export async function refreshCacheStatus(ids: string[]) {
  try {
    const { hasModelInCache } = await lib();
    const out: Record<string, boolean> = {};
    for (const id of ids) {
      const resolved = await resolveModelId(id);
      out[id] = await hasModelInCache(resolved).catch(() => false);
    }
    useAi.setState((s) => ({ cached: { ...s.cached, ...out } }));
  } catch {
    /* cache API unavailable (e.g. insecure context) */
  }
}

export async function deleteModelCache(id: string) {
  const { deleteModelAllInfoInCache } = await lib();
  const resolved = await resolveModelId(id);
  if (useAi.getState().modelId === resolved) await unloadModel();
  await deleteModelAllInfoInCache(resolved);
  await refreshCacheStatus([id]);
}

function friendlyError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/QuotaExceeded|quota/i.test(m)) return 'Not enough browser storage to save the model. Free some space (Settings → Storage) or choose a smaller model.';
  if (/out of memory|OOM|allocation|Device was lost|device lost/i.test(m)) return 'The GPU ran out of memory while loading the model. Close other tabs/apps or choose Quick AI.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'The model download was interrupted (network error). Check your connection and press Retry — already downloaded parts are reused.';
  if (/shader-f16|f16/i.test(m)) return 'Your GPU does not support the required 16-bit shaders for this model.';
  if (/WebGPU|navigator\.gpu|adapter/i.test(m)) return 'WebGPU is not available on this device or browser.';
  return m.slice(0, 300);
}

export async function loadModel(id: string): Promise<boolean> {
  const device = await detectDevice();
  if (!device.webgpu) {
    useAi.setState({ status: 'error', error: device.reason ?? 'WebGPU is not available.' });
    return false;
  }
  const info = modelById(id);
  if (info && !info.f32Id && !device.shaderF16) {
    useAi.setState({ status: 'error', error: `${info.name} requires 16-bit float GPU support (shader-f16), which this device does not offer. Choose Quick AI or Advanced AI instead.` });
    return false;
  }
  const token = ++loadToken;
  const resolved = await resolveModelId(id);
  if (engine && useAi.getState().modelId === resolved && useAi.getState().status === 'ready') return true;
  await unloadModel(true);
  useAi.setState({ status: 'loading', modelId: resolved, progress: 0, progressText: 'Preparing…', startedAt: Date.now(), error: null });
  const t0 = performance.now();
  try {
    const { CreateWebWorkerMLCEngine } = await lib();
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const created = await CreateWebWorkerMLCEngine(worker, resolved, {
      initProgressCallback: (r) => {
        if (token !== loadToken) return;
        useAi.setState({ progress: r.progress, progressText: r.text });
      },
    });
    if (token !== loadToken) { await created.unload().catch(() => {}); return false; }
    engine = created;
    useAi.setState((s) => ({ status: 'ready', progress: 1, progressText: 'Ready', cached: { ...s.cached, [id]: true } }));
    track('feature', 'ai.model-loaded');
    track('perf', 'ai.load', performance.now() - t0);
    return true;
  } catch (e) {
    if (token !== loadToken) return false; // cancelled
    worker?.terminate();
    worker = null;
    engine = null;
    useAi.setState({ status: 'error', error: friendlyError(e), progress: null });
    track('error', 'ai.load-failed');
    return false;
  }
}

/** Cancels an in-progress download/initialisation. Downloaded chunks stay in the cache. */
export function cancelLoad() {
  loadToken++;
  worker?.terminate();
  worker = null;
  engine = null;
  useAi.setState({ status: 'idle', modelId: null, progress: null, progressText: '', error: null });
}

export async function unloadModel(silent = false) {
  const e = engine;
  engine = null;
  try { await e?.unload(); } catch { /* ignore */ }
  worker?.terminate();
  worker = null;
  if (!silent) useAi.setState({ status: 'idle', modelId: null, progress: null, progressText: '' });
}

export const isModelReady = () => !!engine && (useAi.getState().status === 'ready' || useAi.getState().status === 'generating');

export interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  onToken?: (full: string) => void;
  signal?: AbortSignal;
}

/** Streams a completion from the loaded model. Throws if no model is loaded — never fakes output. */
export async function chatComplete(messages: ChatCompletionMessageParam[], opts: ChatOptions = {}): Promise<string> {
  if (!engine) throw new Error('No AI model is loaded.');
  const eng = engine;
  useAi.setState({ status: 'generating' });
  const abort = () => eng.interruptGenerate();
  opts.signal?.addEventListener('abort', abort);
  let full = '';
  try {
    const stream = await eng.chat.completions.create({ messages, stream: true, temperature: opts.temperature ?? 0.4, max_tokens: opts.maxTokens ?? 700 });
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content ?? '';
      if (delta) { full += delta; opts.onToken?.(full); }
      if (opts.signal?.aborted) break;
    }
    return full;
  } catch (e) {
    throw new Error(friendlyError(e));
  } finally {
    opts.signal?.removeEventListener('abort', abort);
    if (engine === eng) useAi.setState({ status: 'ready' });
  }
}
