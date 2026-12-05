/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Relative base ('./') works for GitHub Pages project sites, Electron (app://) and Capacitor alike,
// because routing is hash-based. Override with VITE_BASE if you need an absolute base.
export default defineConfig({
  base: process.env.VITE_BASE || './',
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true, watch: { ignored: ['**/android/**', '**/electron/**', '**/dist/**', '**/tests/**'] } },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    sourcemap: false,
    // Largest chunk is WebLLM (~6 MB); it is lazy-loaded only when the user chooses to load a local model.
    chunkSizeWarningLimit: 7000,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          flow: ['@xyflow/react'],
          editor: [
            'codemirror', '@codemirror/state', '@codemirror/view', '@codemirror/commands', '@codemirror/language',
            '@codemirror/search', '@codemirror/lint', '@codemirror/lang-javascript', '@codemirror/lang-python',
            '@codemirror/lang-html', '@codemirror/lang-css', '@codemirror/lang-json', '@codemirror/lang-markdown',
            '@codemirror/theme-one-dark',
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
