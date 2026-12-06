/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __HAS_LOADING_VIDEO__: boolean;

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_WEB3FORMS_ACCESS_KEY?: string;
  readonly VITE_FEEDBACK_ENDPOINT?: string;
}

interface DesktopBridge {
  platform: 'win32' | 'darwin' | 'linux' | string;
  version: string;
  saveFile(name: string, data: Uint8Array, filters?: Array<{ name: string; extensions: string[] }>): Promise<{ ok: boolean; path?: string; error?: string }>;
  openFile(filters?: Array<{ name: string; extensions: string[] }>): Promise<{ ok: boolean; name?: string; data?: Uint8Array; error?: string }>;
  openExternal(url: string): Promise<boolean>;
}

interface Window {
  desktop?: DesktopBridge;
}
