// The ports of this repository's apps, the one source: the Vite configs (dev and preview) and the
// Playwright configs read them. None is another Fragiola project's (taken: 5174, 5180–5185,
// 5190–5192, 5197–5200, the primitives fixtures' 5320, 5330 and 5340). 5201 is this library's own
// place among them: its site dev (`pnpm site:dev`), which fragiola.com's dev server proxies.
export const PORTS = {
    /** apps/playground: `pnpm dev`, and the production preview `pnpm e2e` and `pnpm perf` open */
    playground: 5310,
    /** apps/perf: the comparison pages (ECharts, ECharts GL, uPlot) */
    perf: 5311,
    /** examples/react: the production build `pnpm e2e` serves (examples/shared/e2e/config.ts) */
    examples: 5312,
    /** examples/react: `pnpm --filter examples-react dev` on its own (site:dev gives it a free port) */
    examplesDev: 5313,
    /** examples/vue: the production build `pnpm e2e` serves */
    examplesVue: 5314,
    /** examples/vue: `pnpm --filter examples-vue dev` on its own */
    examplesVueDev: 5315,
    /** examples/angular: the production build `pnpm e2e` serves */
    examplesAngular: 5316,
    /** examples/angular: `pnpm --filter examples-angular dev` on its own */
    examplesAngularDev: 5317,
    /** examples/svelte: the production build `pnpm e2e` serves */
    examplesSvelte: 5318,
    /** examples/svelte: `pnpm --filter examples-svelte dev` on its own */
    examplesSvelteDev: 5319,
} as const;

/** Each examples app's e2e port, by framework (examples/shared/e2e/config.ts, scripts/visual.ts). */
export const EXAMPLES_E2E_PORTS: Readonly<Record<string, number>> = {
    react: PORTS.examples,
    vue: PORTS.examplesVue,
    angular: PORTS.examplesAngular,
    svelte: PORTS.examplesSvelte,
};

/**
 * `pnpm site:dev`: every framework's embed behind one port, the `devUrl` this project registers in
 * fragiola.com's `projects.json` (guidelines docs/site.md).
 */
export const SITE_DEV_PORT = 5201;

export const PLAYGROUND = `http://localhost:${PORTS.playground}`;
export const BASELINE = `http://localhost:${PORTS.perf}`;

/**
 * Whether a Playwright run reuses a server already answering on its port: only when asked
 * (`E2E_REUSE_SERVER=1`), never by default. A port of this repository is the same in every
 * worktree, so a silent reuse would test another checkout's build, and pass or fail for it.
 * The visual layer asks for it: the Playwright image has no pnpm, so the host serves the embed
 * (examples/shared/scripts/visual.ts).
 */
export function reuseServer(env: NodeJS.ProcessEnv = process.env): boolean {
    return env.E2E_REUSE_SERVER === "1";
}
