import { join } from "node:path";
import {
    defineConfig,
    devices,
    type PlaywrightWorkerOptions,
} from "@playwright/test";
import { BASELINE, PLAYGROUND, reuseServer } from "../../../scripts/ports.ts";

// the repository's root: the apps are built and served from there
const root = join(import.meta.dirname, "..", "..", "..");
// `pnpm perf:profile`: builds that keep their names, so a CPU profile reads (profile.perf.ts)
const buildMode = process.env.PERF_PROFILE ? " --mode profile" : "";

/**
 * The real GPU (`pnpm perf:gpu`, Epic E): the installed Google Chrome, headed on the machine's
 * display, without Playwright's software-GL defaults (SwiftShader, and `--disable-gpu` in some
 * modes), the GPU blocklist ignored. `gpu.setup.ts` probes the renderer first and stops the run on
 * a software one (llvmpipe, SwiftShader), unless PERF_GPU_ALLOW_SOFTWARE=1.
 */
const realGpu: Partial<PlaywrightWorkerOptions> = {
    channel: "chrome",
    headless: false,
    launchOptions: {
        ignoreDefaultArgs: [
            "--enable-unsafe-swiftshader",
            "--use-angle=swiftshader-webgl",
            "--use-gl=angle",
            "--disable-gpu",
        ],
        args: ["--ignore-gpu-blocklist"],
    },
};

/**
 * The perf projects record no Playwright trace (Epic H): its screencast copies every frame in the
 * display compositor (13–27 ms a presented frame here, software) and dropped frames on pages that
 * present only when something changes (a hover over SVG: 14 dropped against 0 without it), more
 * than on a page that presents every frame. The harness records its own Chromium trace.
 */
const perfUse = { trace: "off", screenshot: "off", video: "off" } as const;

// The performance harness (`pnpm perf`, `perf:gpu`, `perf:profile`), local only: its numbers are
// reports, never a gate. It runs against production builds: a dev build's React is far slower and
// would distort every number. The behaviour suites are apart, in apps/playground/e2e (`pnpm e2e`).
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
            // the comparison pages render (`pnpm --filter perf pages`): they are measured, never
            // asserted on, and stay out of `pnpm e2e` and of CI with the libraries they install
            name: "pages",
            testMatch: ["pages/**/*.test.ts"],
            fullyParallel: true,
            workers: 4,
        },
        {
            name: "perf",
            testMatch: ["perf/**/*.perf.ts"],
            fullyParallel: false,
            // one page at a time: parallel pages would share the CPU and skew the numbers
            workers: 1,
            timeout: 30 * 60_000,
            use: perfUse,
        },
        {
            name: "perf-gpu-probe",
            testMatch: ["perf/gpu.setup.ts"],
            use: realGpu,
        },
        {
            name: "perf-gpu",
            testMatch: ["perf/**/*.perf.ts"],
            dependencies: ["perf-gpu-probe"],
            fullyParallel: false,
            workers: 1,
            timeout: 30 * 60_000,
            use: { ...realGpu, ...perfUse },
        },
    ],
    // one page at a time: parallel pages would share the CPU and skew the numbers
    workers: 1,
    webServer: [
        {
            // the ports are the apps' (their vite.config.ts, from scripts/ports.ts)
            command: `pnpm --filter playground exec vite build${buildMode} && pnpm --filter playground preview`,
            cwd: root,
            url: PLAYGROUND,
            reuseExistingServer: reuseServer(),
            timeout: 180_000,
        },
        {
            command: `pnpm --filter perf exec vite build${buildMode} && pnpm --filter perf preview`,
            cwd: root,
            url: BASELINE,
            reuseExistingServer: reuseServer(),
            timeout: 180_000,
        },
    ],
});
