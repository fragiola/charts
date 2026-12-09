import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { PLAYGROUND, reuseServer } from "../../../scripts/ports.ts";

// the repository's root: the apps are built and served from there
const root = join(import.meta.dirname, "..", "..", "..");

// The behaviour, contract, alignment and accessibility suites (`pnpm e2e`, in CI), against a
// production build of the playground. The performance harness and the check that the comparison
// pages render are apart, in apps/perf/harness (`pnpm perf`, local only).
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
    webServer: {
        // the port is the app's (vite.config.ts, from scripts/ports.ts)
        command:
            "pnpm --filter playground build && pnpm --filter playground preview",
        cwd: root,
        url: PLAYGROUND,
        // a server already on the port is reused only when asked: it may be another worktree's
        reuseExistingServer: reuseServer(),
        timeout: 180_000,
    },
});
