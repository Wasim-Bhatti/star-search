// Study tier: PLUMBING
//
// Browser tests run against the built site in `dist/`, served locally by
// `scripts/serve-dist.mjs` with the headers from `vercel.json`. Run `npm run build`
// first. Set CHROMIUM_PATH to use a Chromium that is already installed.
import { defineConfig } from "@playwright/test";

const port = 4173;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  // why not the usual 5 seconds: without a graphics card one picture of the 3D page can hold the whole page for seconds, several in a row
  // on GitHub, and a check then finds the page as it was before. It waits longer, and asks for the same.
  expect: { timeout: 20_000 },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: {
    command: `node scripts/serve-dist.mjs ${port} --sample`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false,
    timeout: 20_000,
  },
});
