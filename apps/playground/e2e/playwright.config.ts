import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { PORTS } from "./src/ports.ts";

// the repository's root: the apps are built and served from there
const root = join(import.meta.dirname, "..", "..", "..");

// The behaviour, contract, alignment and accessibility suites (`pnpm e2e`, in CI), against
// production builds of the playground and of the perf app's comparison pages. The performance
// harness is apart, in apps/perf/harness (`pnpm perf`, local only).
export default defineConfig({
    testDir: "src",
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: [["list"]],
    use: {
        ...devices["Desktop Chrome"],
        trace: "retain-on-failure",
    },
    projects: [
        {
            name: "e2e",
            testMatch: [
                "behaviour/**/*.test.ts",
                "contract/**/*.test.ts",
                "alignment/**/*.test.ts",
                "a11y/**/*.test.ts",
            ],
            fullyParallel: true,
        },
    ],
    webServer: [
        {
            command: `pnpm --filter playground exec vite build && pnpm --filter playground preview --port ${PORTS.playground} --strictPort`,
            cwd: root,
            url: `http://localhost:${PORTS.playground}`,
            reuseExistingServer: !process.env.CI,
            timeout: 180_000,
        },
        {
            command: `pnpm --filter perf exec vite build && pnpm --filter perf preview --port ${PORTS.baseline} --strictPort`,
            cwd: root,
            url: `http://localhost:${PORTS.baseline}`,
            reuseExistingServer: !process.env.CI,
            timeout: 180_000,
        },
    ],
});
