import { defineConfig } from '@playwright/test';

// Smoke-tests the built single file (dist/index.html) outside claude.ai: the game must boot,
// show the title screen and run without a database (saves disabled, like the legacy build).
export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'th-TH',
    // Set PW_CHROME to use an installed Chrome instead of `npx playwright install chromium`.
    launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
  },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
});
