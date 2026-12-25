import { defineConfig } from "@playwright/test";

const live = process.env.E2E_LIVE === "1";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 12_000 },
  use: {
    baseURL: live ? "https://nuxt-fakestoreapi.worksbyaaron.com" : "http://127.0.0.1:4193",
    locale: "zh-TW",
    viewport: { width: 1280, height: 860 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testMatch: "storefront.spec.mjs",
      use: { channel: process.env.E2E_CHANNEL || undefined },
    },
    { name: "webkit", testMatch: "layout.spec.mjs", use: { browserName: "webkit" } },
  ],
  globalSetup: live ? undefined : "./e2e/setup.mjs",
});
