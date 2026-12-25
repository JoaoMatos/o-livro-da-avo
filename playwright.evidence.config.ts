import { defineConfig, devices } from "@playwright/test";
import { cameraWithBook } from "./e2e/support/camera";
import { EVIDENCE_BASE_URL, EVIDENCE_PORT, testServers } from "./e2e/support/env";

/**
 * `pnpm evidence` (scripts/evidence.ts) runs this: the main flow of the app,
 * once, in a real browser, against a production build and the test
 * database. `e2e/evidence/flow.ts` saves the screenshots and the trace.
 */
export default defineConfig({
  testDir: "e2e/evidence",
  testMatch: "flow.ts",
  globalSetup: "./e2e/support/global-setup.ts",
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results/evidence",
  use: {
    baseURL: EVIDENCE_BASE_URL,
    locale: "en-US",
    // The flow records its own trace, with a fixed name, into `evidence/`.
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  // A phone, which is where the app is used.
  projects: [{ name: "phone", use: { ...devices["Pixel 7"], ...cameraWithBook } }],
  // The same servers as `pnpm test:e2e`, on a port of their own. They stop when the flow ends.
  webServer: testServers(EVIDENCE_PORT, EVIDENCE_BASE_URL),
});
