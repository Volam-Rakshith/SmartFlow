import { WaitCompanion } from './Loading';
import { useEffect, useState } from 'react';
import { Bot, Cpu, Download, HardDrive, RotateCcw, Square, Zap } from 'lucide-react';
import { useAi, loadModel, cancelLoad, unloadModel, refreshCacheStatus } from '../ai/engine';
import { ADVANCED_MODEL, MODELS, QUICK_MODEL, formatMB, modelById } from '../ai/models';
import type { ModelInfo } from '../ai/models';
import { detectDevice, modelFit } from '../ai/device';
import type { DeviceInfo } from '../ai/device';
import { useApp } from '../store/app';
import type { AiMode } from '../lib/types';
import { Badge, Button, Callout, Progress, Select } from './ui';
import { cx } from '../lib/utils';

export function modelForMode(mode: AiMode | null, customId: string): ModelInfo {
  if (mode === 'advanced') return ADVANCED_MODEL;
  if (mode === 'custom') return modelById(customId) ?? QUICK_MODEL;
  return QUICK_MODEL;
}

export function useDevice() {
  const [d, setD] = useState<DeviceInfo | null>(null);
  useEffect(() => { void detectDevice().then(setD); }, []);
  return d;
}

/** Model chooser + loader with real download progress, cancel and retry. */
export function AiModelPanel({ compact }: { compact?: boolean }) {
  const ai = useAi();
  const settings = useApp((s) => s.settings);
  const setSettings = useApp((s) => s.setSettings);
  const device = useDevice();
  const [mode, setMode] = useState<AiMode>(settings.aiMode ?? 'quick');
  const [customId, setCustomId] = useState(settings.customModelId || MODELS[2].id);
  const model = modelForMode(mode, customId);

  useEffect(() => { void refreshCacheStatus([QUICK_MODEL.id, ADVANCED_MODEL.id, model.id]); }, [model.id]);

  const loadedInfo = ai.modelId ? modelById(ai.modelId) : undefined;
  const start = () => {
    setSettings({ aiMode: mode, customModelId: mode === 'custom' ? customId : settings.customModelId });
    void loadModel(model.id);
  };

  if (ai.status === 'ready' || ai.status === 'generating') {
    return (
      <div className={cx('flex flex-wrap items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-[13px] dark:border-neutral-900 dark:bg-neutral-950/30', compact && 'py-1.5')}>
        <Bot className="h-4 w-4 text-neutral-700 dark:text-neutral-400" />
        <span className="font-medium">{loadedInfo?.name ?? ai.modelId}</span>
        <span className="text-neutral-500">running locally on this device</span>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => void unloadModel()}>Unload</Button>
      </div>
    );
  }

  if (ai.status === 'loading') {
    const pct = ai.progress !== null ? Math.round(ai.progress * 100) : null;
    return (
      <div className="space-y-2 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
        <div className="flex items-center justify-between gap-2 text-[13px]">
          <span className="font-medium">Loading {loadedInfo?.name ?? ai.modelId}{pct !== null ? ` — ${pct}%` : ''}</span>
          <Button size="sm" variant="secondary" icon={<Square className="h-3.5 w-3.5" />} onClick={cancelLoad}>Cancel</Button>
        </div>
        <Progress value={ai.progress} label="Model download progress" />
        <p className="truncate text-[12px] text-neutral-500" title={ai.progressText}>{ai.progressText}</p>
        <p className="text-[12px] text-neutral-500">The model is saved in the browser cache, so later loads are much faster and work offline. Cancelling keeps already-downloaded parts.</p>
        <WaitCompanion />
      </div>
    );
  }

  const fit = device ? modelFit(device, device.shaderF16 ? model.vramMB : (model.vramMBf32 ?? model.vramMB)) : null;
  const cached = ai.cached[model.id];
  // Some builds exist only in 16-bit-float form; GPUs without the shader-f16 feature cannot run them.
  const f16Only = !!device?.webgpu && !device.shaderF16 && !model.f32Id;

  return (
    <div className="space-y-3">
      {ai.status === 'error' && ai.error && (
        <Callout tone="error" title="The AI model could not be loaded" action={device?.webgpu ? <Button size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={start}>Retry</Button> : undefined}>{ai.error}</Callout>
      )}
      {device && !device.webgpu && (
        <Callout tone="warning" title="Local AI is not available on this device">
          {device.reason} Everything else — the guided project builder, flowcharts, code generation, preview and export — works without AI.
        </Callout>
      )}
      <div className={cx('grid gap-2', compact ? 'sm:grid-cols-3' : 'sm:grid-cols-3')}>
        {([
          { id: 'quick', title: 'Quick AI', icon: <Zap className="h-4 w-4" />, m: QUICK_MODEL, note: 'Faster, smaller download' },
          { id: 'advanced', title: 'Advanced AI', icon: <Cpu className="h-4 w-4" />, m: ADVANCED_MODEL, note: 'Better answers, needs more memory' },
          { id: 'custom', title: 'Other model', icon: <HardDrive className="h-4 w-4" />, m: modelById(customId) ?? MODELS[2], note: 'Choose from the list' },
        ] as const).map((o) => (
          <button
            key={o.id}
            onClick={() => setMode(o.id)}
            aria-pressed={mode === o.id}
            className={cx('rounded-lg border p-3 text-left transition-colors', mode === o.id ? 'border-accent-500 bg-accent-50/60 dark:bg-accent-700/10' : 'border-neutral-200 hover:border-neutral-300 dark:border-neutral-800 dark:hover:border-neutral-700')}
          >
            <div className="flex items-center gap-1.5 text-sm font-semibold">{o.icon}{o.title}{ai.cached[o.m.id] && <Badge tone="success" className="ml-auto">Downloaded</Badge>}</div>
            <div className="mt-1 text-[12px] text-neutral-600 dark:text-neutral-400">{o.m.name}</div>
            <div className="text-[12px] text-neutral-500">{formatMB(o.m.downloadMB)} download · {o.note}</div>
          </button>
        ))}
      </div>
      {mode === 'custom' && (
        <Select value={customId} onChange={(e) => setCustomId(e.target.value)} aria-label="Model">
          {MODELS.map((m) => <option key={m.id} value={m.id}>{m.name} — {formatMB(m.downloadMB)} download, ~{formatMB(m.vramMB)} GPU memory</option>)}
        </Select>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" icon={<Download className="h-4 w-4" />} onClick={start} disabled={!device?.webgpu || f16Only}>
          {cached ? `Load ${model.name}` : `Download & load (${formatMB(model.downloadMB)})`}
        </Button>
        {f16Only && <span className="text-[12px] text-amber-700 dark:text-amber-400">This model needs a GPU with 16-bit float support, which this device lacks. Choose Quick or Advanced AI instead.</span>}
        {fit && device?.webgpu && !f16Only && <span className={cx('text-[12px]', fit.fit === 'risky' ? 'text-amber-700 dark:text-amber-400' : 'text-neutral-500')}>{fit.note}</span>}
      </div>
      {!compact && <p className="text-[12px] text-neutral-500">{model.description} Context window: {model.contextTokens.toLocaleString()} tokens. The model runs on your GPU via WebGPU; nothing you type is sent to a server. Small local models make mistakes — always review their suggestions.</p>}
    </div>
  );
}
