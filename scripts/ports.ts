// The ports of this repository's apps, the one source: the Vite configs (dev and preview) and the
// Playwright configs read them. None is another Fragiola project's (taken: 5174, 5180–5185,
// 5190–5192, 5197–5200, the primitives fixtures' 5320, 5330 and 5340); 5201 is this library's
// site dev (`pnpm site:dev`).
export const PORTS = {
    /** apps/playground: `pnpm dev`, and the production preview `pnpm e2e` and `pnpm perf` open */
    playground: 5310,
    /** apps/perf: the comparison pages (ECharts, ECharts GL, uPlot) */
    perf: 5311,
} as const;

export const PLAYGROUND = `http://localhost:${PORTS.playground}`;
export const BASELINE = `http://localhost:${PORTS.perf}`;
