import { defineConfig } from '@playwright/test';
const port=Number(process.env.OBA_TEST_PORT??4176);
const url='http://127.0.0.1:'+port;
export default defineConfig({
  testDir: './tests', testMatch: '**/*.spec.ts', workers: 1,
  use: { baseURL: url, browserName: 'chromium' },
  webServer: { command: 'pnpm build && pnpm exec vite preview --host 127.0.0.1 --port '+port+' --strictPort --bypass-lock', url, reuseExistingServer: false },
});
