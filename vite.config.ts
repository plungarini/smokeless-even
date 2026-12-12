import { existsSync, readdirSync, rmSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { PluginOption } from 'vite';
import { packFontTables } from './scripts/pack-font-tables';

const NOTICE =
  '/*! Includes Firebase, idb (Apache-2.0, ISC) (c) Google LLC and Jake Archibald; React (MIT) (c) Meta; pako, UPNG.js, tailwind-merge, clsx (MIT); class-variance-authority (Apache-2.0). */';

// Force a full page reload on any src/ change during dev. Module-level
// singletons (appStore, pageCreated, bootstrapPromise) must reset in lockstep
// with the Even bridge, which does not survive HMR patches cleanly.
const evenHudFullReload = (): PluginOption => ({
  name: 'even-hud-full-reload',
  apply: 'serve',
  handleHotUpdate({ server, file }) {
    if (file.endsWith('index.html') || file.includes('/src/') || file.includes('\\src\\')) {
      server.ws.send({ type: 'full-reload', path: '*' });
      return [];
    }
  },
});

/** Pretext's CJK width table, a fifth of the size and measuring the same. */
const compactFontTables = (): PluginOption => ({
  name: 'compact-font-tables',
  apply: 'build',
  transform(code, id) {
    if (!id.replace(/\\/g, '/').endsWith('/@evenrealities/pretext/dist/font_measure.js')) return;
    return { code: packFontTables(code), map: null };
  },
});

/** The screenshots in public/ are for the repo and the listing, not for the package. */
const dropScreenshots = () => ({
  name: 'drop-screenshots',
  apply: 'build' as const,
  closeBundle() {
    rmSync('dist/screenshots', { recursive: true, force: true });
  },
});

/** @fontsource lists a .woff fallback after each .woff2; every WebView loads the .woff2. */
const dropWoffFallbacks = () => ({
  name: 'drop-woff-fallbacks',
  apply: 'build' as const,
  closeBundle() {
    if (!existsSync('dist/assets')) return;
    for (const file of readdirSync('dist/assets')) {
      if (file.endsWith('.woff')) rmSync(`dist/assets/${file}`);
    }
  },
});

/** React's error messages link to react.dev, which the Even Hub review reports as an undeclared host. */
const dropReactErrorUrl = () => ({
  name: 'drop-react-error-url',
  apply: 'build' as const,
  renderChunk(code: string) {
    const url = 'https://react.dev/errors/';
    if (!code.includes(url)) return null;
    // Same length, so the source maps stay exact.
    return { code: code.replaceAll(url, 'React error number: '.padEnd(url.length)), map: null };
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), evenHudFullReload(), compactFontTables(), dropScreenshots(), dropWoffFallbacks(), dropReactErrorUrl()],
  base: './',
  // The libraries repeat their licence header in every module: 130 KB of it. One notice stands for all.
  esbuild: { legalComments: 'none', banner: NOTICE },
  server: {
    host: true,
    port: 5173,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
  },
});
