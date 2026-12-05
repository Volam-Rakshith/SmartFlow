// Branding is configurable: the final product name has not been chosen yet.
// Change VITE_APP_NAME in .env (or edit the defaults below) — nothing else hard-codes the name.
export const BRAND = {
  name: (import.meta.env.VITE_APP_NAME || 'FlowGenesis').slice(0, 40),
  tagline: 'Turn ideas and flowcharts into working source code',
  version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0',
  /** Short name used for storage keys. Changing it starts with empty local storage. */
  storageKey: 'flowgenesis',
  repoUrl: '',
};
