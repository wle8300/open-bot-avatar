import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests', testMatch: '**/*.spec.ts', workers: 1,
  use: { baseURL: 'http://127.0.0.1:4176', browserName: 'chromium' },
  webServer: { command: 'pnpm build && pnpm preview', url: 'http://127.0.0.1:4176', reuseExistingServer: false },
});
