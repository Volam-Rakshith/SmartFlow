// Curated WebLLM models. Download sizes were measured from each model's ndarray-cache.json on
// Hugging Face (weights only; the WebGPU library adds a few MB). VRAM figures come from WebLLM's
// prebuilt config. All run fully on the user's device once downloaded.

export interface ModelInfo {
  id: string;
  /** Fallback build for GPUs without 16-bit float shader support. */
  f32Id?: string;
  name: string;
  family: string;
  downloadMB: number;
  vramMB: number;
  vramMBf32?: number;
  contextTokens: number;
  description: string;
}

export const MODELS: ModelInfo[] = [
  { id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', f32Id: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC', name: 'Qwen2.5 0.5B Instruct', family: 'Qwen2.5', downloadMB: 278, vramMB: 945, vramMBf32: 1060, contextTokens: 4096, description: 'Small and fast. Good for short answers and simple questions.' },
  { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', f32Id: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC', name: 'Qwen2.5 1.5B Instruct', family: 'Qwen2.5', downloadMB: 869, vramMB: 1630, vramMBf32: 1889, contextTokens: 4096, description: 'Noticeably better reasoning and code explanations. Needs more memory.' },
  { id: 'SmolLM2-360M-Instruct-q4f16_1-MLC', name: 'SmolLM2 360M Instruct', family: 'SmolLM2', downloadMB: 204, vramMB: 376, contextTokens: 4096, description: 'Smallest option for very low-memory devices. Limited quality.' },
  { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', f32Id: 'Llama-3.2-1B-Instruct-q4f32_1-MLC', name: 'Llama 3.2 1B Instruct', family: 'Llama 3.2', downloadMB: 695, vramMB: 879, vramMBf32: 1129, contextTokens: 4096, description: 'Balanced general-purpose small model.' },
  { id: 'Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC', name: 'Qwen2.5 Coder 1.5B Instruct', family: 'Qwen2.5 Coder', downloadMB: 869, vramMB: 1630, contextTokens: 4096, description: 'Tuned for code; weaker at general conversation.' },
  { id: 'Qwen2.5-3B-Instruct-q4f16_1-MLC', name: 'Qwen2.5 3B Instruct', family: 'Qwen2.5', downloadMB: 1736, vramMB: 2505, contextTokens: 4096, description: 'Best quality here, but a large download and only for devices with a capable GPU and 8 GB+ RAM.' },
];

export const QUICK_MODEL = MODELS[0];
export const ADVANCED_MODEL = MODELS[1];

export const modelById = (id: string) => MODELS.find((m) => m.id === id || m.f32Id === id);

export function formatMB(mb: number) {
  return mb >= 1000 ? `${(mb / 1000).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}
