// Study tier: PLUMBING
//
// Unit tests run in Node with no browser and no network. Layout and keyboard paths are
// tested with Playwright instead (`e2e/`).
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
  },
});
