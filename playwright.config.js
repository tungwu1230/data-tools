import { defineConfig } from "@playwright/test";

const url = "http://localhost:4173/data-tools/";
const chrome = { channel: "chrome", locale: "zh-TW" }; // the installed Google Chrome, nothing to download

// Walks through the built app in a real browser, once per screen size (e2e/).
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: url, trace: "off" },
  projects: [
    { name: "desktop", use: { ...chrome, viewport: { width: 1440, height: 900 } } },
    {
      name: "phone",
      use: {
        ...chrome,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: "pnpm run build && pnpm run preview --port 4173 --strictPort",
    url,
    reuseExistingServer: !process.env.CI,
  },
});
