// From Pivot Table (fragiola/pivot-table, examples/shared/e2e/config.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { join } from "node:path";
import {
    defineConfig,
    devices,
    type PlaywrightTestConfig,
} from "@playwright/test";
import { PORTS, reuseServer } from "../../../scripts/ports.ts";
import { FRAMEWORKS, type Framework } from "../src/framework.ts";
import { embedBase } from "./available.ts";
import { screenshotsDir } from "./visual-examples.ts";

const CI = Boolean(process.env.CI);

/**
 * The Playwright config of a framework's examples app (`examples/<framework>/playwright.config.ts`
 * is `export default examplesE2eConfig("<framework>")`): the shared specs of this directory, run
 * against a production build of that app's embed, under the base it is deployed at, served with a
 * host page that embeds it in an iframe (serve.ts).
 *
 * The app's `build` script builds the embed for `EMBED_BASE` into `EMBED_OUT_DIR`, against the
 * packages' `dist`: build them first (`pnpm build` at the root does). `EXAMPLES_E2E_PORT` moves
 * the server (by default `PORTS.examples` of scripts/ports.ts, then the next ones in `FRAMEWORKS`
 * order).
 */
export function examplesE2eConfig(framework: Framework): PlaywrightTestConfig {
    // read by the specs (helpers.ts) in the runner and in every worker, which load this config too
    process.env.EXAMPLES_FRAMEWORK = framework;
    const port = Number(
        process.env.EXAMPLES_E2E_PORT ??
            PORTS.examples + FRAMEWORKS.indexOf(framework),
    );
    const base = embedBase(framework);
    const serve = join(import.meta.dirname, "serve.ts");
    return defineConfig({
        testDir: import.meta.dirname,
        fullyParallel: true,
        forbidOnly: CI,
        retries: CI ? 2 : 0,
        // in CI this suite has its own job, in parallel with the playground's
        workers: CI ? 2 : 4,
        reporter: CI ? [["line"], ["html", { open: "never" }]] : "line",
        // the visual layer (visual.spec.ts): one golden set per framework, with no platform in
        // the name, since it is made and compared in one image only
        snapshotPathTemplate: join(screenshotsDir(framework), "{arg}{ext}"),
        expect: {
            // a few pixels of slack for a rasteriser that rounds an edge the other way on
            // another CPU; a changed look moves thousands
            toHaveScreenshot: {
                animations: "disabled",
                caret: "hide",
                maxDiffPixels: 64,
            },
        },
        use: {
            baseURL: `http://localhost:${port}${base}`,
            trace: "on-first-retry",
            locale: "en-US",
        },
        projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
        webServer: {
            // run in the app's directory (the config's)
            // one build per port, so two runs on two ports never share one
            command: `pnpm run build && node "${serve}" ${port} .e2e/dist-${port} ${base}`,
            env: {
                EMBED_BASE: base,
                EMBED_OUT_DIR: `.e2e/dist-${port}`,
            },
            url: `http://localhost:${port}${base}index.html`,
            // only when asked (the visual layer's script): it may be another worktree's server
            reuseExistingServer: reuseServer(),
            timeout: 180_000,
        },
    });
}
