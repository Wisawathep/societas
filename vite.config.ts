/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';
import { legacyGame } from './src/legacy/plugin.ts';

// Builds dist/index.html as ONE self-contained file (JS + CSS inlined), which is what a
// Claude Artifact needs. Fonts still come from Google Fonts like the legacy build.
export default defineConfig({
  plugins: [legacyGame(fileURLToPath(new URL('./src/legacy/game', import.meta.url)), {
    ENGINE: fileURLToPath(new URL('./src/engine/index.ts', import.meta.url)),
    BRIDGE: fileURLToPath(new URL('./src/store/bridge.ts', import.meta.url)),
    AI: fileURLToPath(new URL('./src/ai/index.ts', import.meta.url)),
    SAVES: fileURLToPath(new URL('./src/platform/saves.ts', import.meta.url)),
    CONTENT: fileURLToPath(new URL('./src/content/cards.ts', import.meta.url)),
    SIDE: fileURLToPath(new URL('./src/content/side/index.ts', import.meta.url)),
    UI: fileURLToPath(new URL('./src/ui/modals.tsx', import.meta.url)),
  }), react(), tailwindcss(), viteSingleFile()],
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, cssCodeSplit: false },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
