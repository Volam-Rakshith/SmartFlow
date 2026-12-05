// Detects what the current device can realistically run. Browsers expose limited information:
// navigator.deviceMemory is Chromium-only and capped at 8 (GB); WebGPU may be missing entirely.

export interface DeviceInfo {
  webgpu: boolean;
  reason?: string;
  shaderF16: boolean;
  adapter?: string;
  maxBufferMB?: number;
  ramGB?: number;
  cores?: number;
  mobile: boolean;
}

let cached: Promise<DeviceInfo> | null = null;

interface GPUAdapterLike {
  features: { has(f: string): boolean };
  limits: { maxBufferSize: number; maxStorageBufferBindingSize: number };
  info?: { vendor?: string; architecture?: string; description?: string };
}

export function detectDevice(): Promise<DeviceInfo> {
  if (cached) return cached;
  cached = (async () => {
    const nav = navigator as Navigator & { deviceMemory?: number; gpu?: { requestAdapter(o?: object): Promise<GPUAdapterLike | null> } };
    const base: DeviceInfo = {
      webgpu: false,
      shaderF16: false,
      ramGB: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
      cores: nav.hardwareConcurrency || undefined,
      mobile: /Android|iPhone|iPad|Mobile/i.test(nav.userAgent),
    };
    if (!window.isSecureContext) return { ...base, reason: 'WebGPU requires a secure (HTTPS) context.' };
    if (!nav.gpu) return { ...base, reason: 'This browser does not support WebGPU. Try a recent Chrome or Edge on desktop, or Chrome 121+ on Android.' };
    try {
      const adapter = (await nav.gpu.requestAdapter({ powerPreference: 'high-performance' })) ?? (await nav.gpu.requestAdapter());
      if (!adapter) return { ...base, reason: 'WebGPU is present but no compatible GPU adapter was found (it may be disabled or blocklisted).' };
      const info = adapter.info;
      return {
        ...base,
        webgpu: true,
        shaderF16: adapter.features.has('shader-f16'),
        adapter: [info?.vendor, info?.architecture || info?.description].filter(Boolean).join(' ') || undefined,
        maxBufferMB: Math.round(Math.min(adapter.limits.maxBufferSize, adapter.limits.maxStorageBufferBindingSize) / 1048576),
      };
    } catch (e) {
      return { ...base, reason: `Could not initialise WebGPU: ${e instanceof Error ? e.message : String(e)}` };
    }
  })();
  return cached;
}

export type Fit = 'good' | 'risky' | 'unsupported';

/** Rough suitability estimate — honest about being an estimate. */
export function modelFit(d: DeviceInfo, vramMB: number): { fit: Fit; note: string } {
  if (!d.webgpu) return { fit: 'unsupported', note: d.reason ?? 'WebGPU unavailable.' };
  const ram = d.ramGB;
  if (ram !== undefined && ram < 4 && vramMB > 1000) return { fit: 'risky', note: `This device reports about ${ram} GB of memory; this model needs roughly ${Math.round(vramMB / 100) / 10} GB and may fail or slow the device.` };
  if (ram !== undefined && ram <= 4 && vramMB > 1700) return { fit: 'risky', note: 'Likely too large for a 4 GB device.' };
  if (d.mobile && vramMB > 1700) return { fit: 'risky', note: 'Large models often fail on phones because of GPU memory limits.' };
  return { fit: 'good', note: ram === undefined ? 'Memory size not reported by this browser; suitability is an estimate.' : `Should fit (device reports ≈${ram >= 8 ? '8+' : ram} GB).` };
}
