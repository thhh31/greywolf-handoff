import { defineConfig } from '@playwright/test';

const frontendPort = 14173;
const apiPort = 18787;
const frontend = `http://127.0.0.1:${frontendPort}`;
const api = `http://127.0.0.1:${apiPort}`;
const basePath = '/greywolf-handoff/';
const baseURL = `${frontend}${basePath}`;

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  retries: 0,
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${frontendPort} --strictPort`,
      url: baseURL,
      env: { VITE_BASE_PATH: basePath, VITE_API_URL: api },
    },
    {
      command:
        'npm exec -- wrangler dev --local --config tests/browser/wrangler.jsonc' +
        ` --ip 127.0.0.1 --port ${apiPort} --var ALLOWED_ORIGIN:${frontend} --persist-to test-results/offline-quota`,
      url: `${api}/ready`,
      env: { WRANGLER_SEND_METRICS: 'false' },
    },
  ],
});
