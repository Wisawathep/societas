/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds dist/index.html as ONE self-contained file (JS + CSS inlined), which is what a
// Claude Artifact needs. Fonts still come from Google Fonts like the legacy build.
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, cssCodeSplit: false },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
