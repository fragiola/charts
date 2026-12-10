# Final report of v1: what it delivers, how each guarantee is tested, what stays open

Epic #25, Issue #24. This page closes v1 of `@fragiola/charts` and `@fragiola/charts-react`: the
cartesian family (line, area, bar and scatter on time, linear, log and band scales). It says
what the two packages deliver, names the test files behind every guarantee of the brief, records
the final check with its two searches (nothing from a reference, no budget anywhere), and lists
what stays open and what waits for a person.

**Updated after Epic #38** (v1 hardening, Issues #33 to #37): the defects the v1 Epics and their
reviews left were fixed with tests (decisions 191 to 194), every docs page was read against the
code, two examples were added, and a push to `main` now refreshes fragiola.com. What changed is in
[The hardening](#the-hardening-epic-38); the lists below are current with it.

**Updated after Epic #43** (the Vue adapter, Issues #40 to #42): `@fragiola/charts-vue` renders
every part of the React package with the same contract, the 33 examples run in Vue under the same
e2e, and every docs page shows Vue beside React. What it adds is in
[The Vue adapter](#the-vue-adapter-epic-43).

**Updated after Epic #47** (the Angular adapter, Issues #44 to #46): `@fragiola/charts-angular`
renders every part of the React package with the same contract as directives on the app's own
elements, the 33 examples run in Angular under the same e2e, and every docs page shows Angular
beside React and Vue. What it adds is in [The Angular adapter](#the-angular-adapter-epic-47).

**Updated after Epic #51** (the Svelte adapter, Issues #48 to #50): `@fragiola/charts-svelte`
renders every part of the React package with the same contract in Svelte 5 runes, the 33 examples
run in Svelte under the same e2e, and every docs page shows Svelte beside React, Vue and Angular.
What it adds is in [The Svelte adapter](#the-svelte-adapter-epic-51).

[`final.md`](final.md) is the proof of concept's report (the questions Q1 to Q8). This page is
about the library built from it. Every number here is a report from one machine (Intel
i7-10700F, headless Chromium on a software GPU): it compares only with the numbers beside it, and
nothing in the repository asserts a time or a size.

**Releasing is set up.** The packages are at `0.0.0` until the first Version Packages PR is
merged; `.github/workflows/release.yml` then publishes them
([after the validation](#after-the-maintainer-validates)).

## What v1 delivers

- **`@fragiola/charts`**, the core, with no runtime dependency and no framework: scales (linear,
  log, time in a named zone, band), ticks, curves, stacks, min-max and LTTB downsampling, the data
  store (typed arrays, append and sliding windows), rows and field inference, the model (a
  versioned JSON document, commands on a bus, `run` / `can` / `check` / `get` / `is`, `use`,
  `subscribe`, `dispatch`), its JSON Schemas, the engine (measure, gestures, keyboard, hover,
  brush, the view), the render pipeline (mark buffers, the viewport as a transform, one hit
  index), structured navigation, typed announcements, the chart summary and the data table's
  rows. Opt-in entries: `/canvas`, `/webgl`, `/worker` (the painters) and `/format` (`Intl`
  formatters).
- **`@fragiola/charts-react`**, the adapter: the unstyled `Chart.*` parts (root, plot, layers,
  series, line, area, bars, points, axes and ticks, gridlines, crosshair, tooltip, legend, brush
  and its handles, selected points, focus indicator, live region, data table, empty state), the
  part hooks, `typedChart`, the few-lines path (`rows` and `series` on the root) and the painter
  components at `/canvas`, `/webgl` and `/worker`. It re-exports the core.
- **`@fragiola/charts-vue`**, the Vue adapter (Epic #43): the same parts, painter components,
  entries and data table in the Vue idiom (`as` and the `#render` slot, scoped slots, `v-model`,
  events), the composables with the hooks' names, and `typedChart`. It re-exports the core.
- **`@fragiola/charts-angular`**, the Angular adapter (Epic #47): the same parts as standalone
  directives on the app's own elements (Angular 22, zoneless), item templates for the children
  functions, `state` signals, two-way bindings and outputs on the root, the injection functions
  for the hooks, the painter directives and the data table. It re-exports the core.
- **`@fragiola/charts-svelte`**, the Svelte adapter (Epic #51): the same parts, painter components,
  entries and data table in Svelte 5 runes (the `render` and `children` snippets, `bind:` and
  lowercase callbacks, `bind:painter`), the runes with the hooks' names, and `typedChart`. It
  re-exports the core.
- **The documentation** exported for fragiola.com (`pnpm site:export`, React, Vue, Angular and
  Svelte): 64 pages (getting started, concepts, guides, the API reference), each adapter's code in
  its own `<Framework>`, whose code blocks are compiled (React's and the core's by `tsc`, Vue's by
  `vue-tsc`, Angular's by `ngc` with strict templates, Svelte's by `svelte-check`) and run, and
  whose React, Vue and Svelte modules are rendered once on the server (Angular's are compiled
  only), by
  `site/tests/snippets.test.ts`, and whose reference tables are checked against the source by
  `site/tests/docs-reference.test.ts`.
- **The examples gallery**: 33 examples in six levels, in React, in Vue, in Angular and in Svelte,
  each in five themes, with no colour from the library.

  | level | examples |
  | --- | --- |
  | Basics | `basic-line`, `time-lines`, `grouped-bars`, `stacked-bars`, `horizontal-bars`, `area`, `stacked-area`, `scatter`, `mixed-axes`, `empty-state` |
  | Styling recipes | `composed-line`, `custom-render`, `custom-tooltip`, `custom-legend` |
  | Interaction | `selectable-bars`, `zoom-pan-brush`, `synced-charts`, `brush-select` |
  | Data and renderers | `scatter-canvas`, `streaming`, `line-1m`, `scatter-300k`, `scatter-1m`, `scatter-worker`, `scatter-webgl` |
  | Accessibility | `accessible-line`, `keyboard-navigation`, `data-table` |
  | Model API | `undo-redo`, `url-state`, `assistant`, `typed-ids`, `typed-rows` |

  App policy stays app code: the undo history and the URL state are `_kit` files a reader copies
  (`examples/react/src/examples/_kit/undo.ts`, `url-state.ts`), and the assistant is a script in
  the example's own folder, with no network and no key.
- **The playground** (`apps/playground`, 26 scenarios) and its Playwright suite, the comparison
  app and the performance harness (`apps/perf`, local only), and the seeded datasets.

## Every guarantee, and the tests behind it

Paths are from the repository's root. `core` stands for `packages/core/tests`, `react` for
`packages/react/tests`, `playground` for `apps/playground/e2e/src`, `examples` for
`examples/shared/e2e`.

### The architecture

| guarantee | tests |
| --- | --- |
| A framework-free core with **zero runtime dependencies** that computes everything but pixels | `core/guard.test.ts` (no dependency, no framework import, no global `document` or `window`, style written in one file only, no `any` in exported declarations); `tests/dependencies.test.ts` (the package manifests; the baseline libraries only in `apps/perf`); `tests/check-package.test.ts` and `pnpm check:package` (the packed tarballs); `react/server.test.tsx` (the view is computed with no DOM); `core/engine/chart-engine.test.ts`, `core/engine/series-geometry.test.ts`, `core/scale/*`, `core/tick/*`, `core/geometry/*` (what it computes) |
| **Data outside the model**, in typed arrays | `core/data/create-chart-data.test.ts`, `core/data/float-column.test.ts`, `core/data/append.test.ts`, `core/data/extent-window.test.ts` (the store); `core/schema/schemas.test.ts` (the document's schema equals its type and admits no other field: descriptors and interaction state, never values), `core/model/create-chart-model.test.ts` (the document is frozen JSON and round-trips); `core/commands/streaming-commands.test.ts`, `core/engine/streaming.test.ts` (references follow an append and a head drop) |
| **Min-max and LTTB downsampling** | `core/downsample/downsample.test.ts`, `core/downsample/growing-min-max-index.test.ts`; `core/engine/series-geometry.test.ts` (per pixel column, extremes kept); `playground/behaviour/line-1m.test.ts` and `examples/examples/line-1m.spec.ts` (a million points drawn with a few thousand) |
| **One spatial hit index** | `core/hit/create-buffer-index.test.ts`, `core/hit/create-scatter-index.test.ts`, `core/hit/hit.test.ts`, `core/hit/hover-stream.test.ts`, `core/hit/points-in-brush.test.ts`, `core/engine/deferred-hit.test.ts`, `core/engine/hover-points.test.ts` |
| **Mark buffers with the viewport as a transform**, so zoom and pan run no layout | `core/marks/mark-buffers.test.ts`, `core/marks/marks.test.ts`, `core/coord/view-transform.test.ts`, `core/engine/pipeline.test.ts` and `core/engine/layout-life-cycle.test.ts` (the buffers are kept through a zoom and a pan; a layout runs once and its view follows the viewport by transform), `core/engine/gestures.test.ts`; `playground/behaviour/pipeline-gesture-frames.test.ts`, `playground/behaviour/gesture-frames.test.ts` |
| **SVG, canvas (opt-in), WebGL (opt-in) and worker painters** | SVG: `react/chart.test.tsx`, `react/parts.test.tsx`, `react/pipeline.test.tsx`. Canvas: `core/canvas/*` (fourteen files), `react/canvas.test.tsx`, `react/marks-canvas.test.tsx`, `playground/behaviour/canvas.test.ts`, `playground/behaviour/progressive.test.ts`. WebGL: `core/webgl/*` (eight files), `playground/behaviour/webgl.test.ts`, `playground/alignment/webgl-context-loss.test.ts`. Worker: `core/worker/*`, `react/worker.test.tsx`, `playground/behaviour/webgl.test.ts` (painted in the worker, hovered on the page). Opt-in as an entry the main entry never imports: `core/canvas/entry.test.ts`, `core/webgl/entry.test.ts`, `core/worker/entry.test.ts`, `react/canvas-entry.test.ts`, `react/webgl-entry.test.ts`, `react/worker-entry.test.ts`. Painters follow their root's engine: `react/painters-follow-engine.test.tsx`. In the gallery: `examples/examples/scatter-canvas.spec.ts`, `scatter-300k.spec.ts`, `scatter-1m.spec.ts`, `scatter-webgl.spec.ts`, `scatter-worker.spec.ts` |
| **Hybrid layers**: a canvas and the SVG parts at the same device pixels | `playground/alignment/hybrid-alignment.test.ts`, `geometry-alignment.test.ts`, `fractional-alignment.test.ts`, `pipeline-alignment.test.ts`, `webgl-alignment.test.ts`, `painter-looks.test.ts`; `core/geometry/backing-store.test.ts`; layers in document order: `examples/examples/scatter-canvas.spec.ts` |

### The model API

| guarantee | tests |
| --- | --- |
| `run` / `can` / `check` / `get` / `is` | `core/model/create-chart-model.test.ts`, `core/commands/commands.test.ts`, `core/types/*` (the typed ids, compiled); `react/root.test.tsx` (the root's props as commands) |
| **Commands** on a bus, results that never throw | `core/commands/commands.test.ts`, `core/commands/descriptor-commands.test.ts`, `core/commands/streaming-commands.test.ts`, `core/commands/restore-commands.test.ts`, `core/model/bus-order.test.ts`; the generated commands page stays in step: `tests/generate-command-docs.test.ts` (`pnpm check:commands`) |
| **Middleware** | `core/commands/commands.test.ts` (outermost first, veto, a rewritten payload validated again, a throw as `middleware_error`, dry runs), `core/model/bus-order.test.ts`; `examples/examples/assistant.spec.ts` (the permission boundary) |
| **JSON `dispatch`** of untrusted input | `core/commands/dispatch.test.ts`, `core/schema/validate-schema.test.ts`; `playground/behaviour/model-api.test.ts` (six app scenarios: synced charts, URL state, undo, the scripted assistant, a cross filter, a live feed); `examples/examples/url-state.spec.ts`, `assistant.spec.ts`, `undo-redo.spec.ts`, `synced-charts.spec.ts` |

### The headless parts

| guarantee | tests |
| --- | --- |
| Unstyled `Chart.*` parts with `data-*`, `className` as a function of state, `render`, children functions and hooks | `react/parts.test.tsx`, `react/chart.test.tsx`, `react/root.test.tsx`, `react/brush.test.tsx`, `react/marks.test.tsx`, `react/life-cycle.test.tsx`, `react/sizing.test.tsx`; `examples/examples/custom-render.spec.ts`, `custom-tooltip.spec.ts`, `custom-legend.spec.ts`, `composed-line.spec.ts` |
| **The contract test: every part renders unstyled** | `playground/contract/primitives.test.ts` (the bare parts and the default structures: `data-charts-part` on every element, no text, no name, structural style only); `react/no-color.test.tsx`; in the gallery, `examples/react/tests/examples.test.ts` (no class in a `.tsx`) and `examples/react/tests/themes.test.ts` (no fixed colour, every token declared by every theme) |
| Canvas and WebGL **styled from CSS custom properties or a paint function** | `core/canvas/read-chart-tokens.test.ts`, `core/canvas/normalize-color.test.ts`, `core/canvas/create-canvas-painter.test.ts`, `core/canvas/create-crosshair-painter.test.ts`, `react/crosshair-canvas.test.tsx`; `playground/alignment/painter-looks.test.ts`, `playground/behaviour/webgl.test.ts` (a theme switch repaints without a reload); `examples/themes.spec.ts`, `examples/examples/scatter-canvas.spec.ts`; `examples/shared/tests/themes.test.ts` |

### Accessibility

| guarantee | tests |
| --- | --- |
| Keyboard and screen reader support **on every renderer**, with **no library announcement text** | `core/keyboard/keyboard-engine.test.ts`, `core/keyboard/keymap.test.ts`, `core/keyboard/chart-summary.test.ts`, `core/navigation/navigate.test.ts`, `core/navigation/series-order-stream.test.ts`, `react/a11y.test.tsx`; `playground/a11y/keyboard.test.ts` (SVG and canvas, a million-point line and 300 k unsorted points); `examples/examples/accessible-line.spec.ts`, `keyboard-navigation.spec.ts`, and the keyboard walks of `scatter-canvas`, `scatter-1m`, `scatter-webgl` and `scatter-worker`; no text of the library's: `core/keyboard/keyboard-engine.test.ts` (every announcement is a JSON record), `playground/contract/primitives.test.ts` |
| **A data table** | `core/table/join-series.test.ts`, `core/table/order-rows.test.ts`, `core/table/window-rows.test.ts`, `core/data/create-data-table.test.ts`, `react/data-table.test.tsx`; `examples/examples/data-table.spec.ts`, `accessible-line.spec.ts` |
| **axe: 0 violations** | `examples/smoke.spec.ts` (every example in every theme), `examples/forced-colors.spec.ts`; `playground/a11y/keyboard.test.ts`, `playground/behaviour/canvas.test.ts`, `composition.test.ts`, `great-defaults.test.ts`, `line-1m.test.ts`, `shell.test.ts` |

### The six goals that make it exceptional

| goal | tests |
| --- | --- |
| **Headless, accessible and fast at once** | the three groups above on the same charts: `examples/smoke.spec.ts` runs every example, the million-point ones included, through the same checks (an accessible name, one tab stop, axe, no console error); `playground/a11y/keyboard.test.ts` walks the largest scenarios by keyboard |
| **Structured navigation, the data table, forced colours, reduced motion, and the app owns all text** | navigation and table: the rows above. Forced colours: `examples/forced-colors.spec.ts`, `examples/shared/tests/themes.test.ts` (contrast and the cue tokens). Reduced motion: `playground/a11y/reduced-motion.test.ts`. Text: `core/keyboard/keyboard-engine.test.ts`, `playground/contract/primitives.test.ts`, `react/a11y.test.tsx` (records in, the app's sentences out) |
| **A JSON document with a published JSON Schema, validated commands, `get("commands")`, and the AI and automation guide** | `core/schema/schemas.test.ts`, `core/schema/validate-schema.test.ts`, `tests/generate-schemas.test.ts` (`pnpm check:schemas`: the published files are the generated ones), `tests/playground-documents.test.ts` (every scenario's document validates); `core/commands/dispatch.test.ts`, `core/commands/commands.test.ts` (`get("commands")` with each command's schemas); the guide's code is compiled and run by `site/tests/snippets.test.ts`, and its example is `examples/examples/assistant.spec.ts` |
| **Plot-level defaults** | `core/defaults/infer-chart.test.ts`, `core/data/fields.test.ts`, `core/format/*` (seven files); `playground/behaviour/great-defaults.test.ts` |
| **A basic line chart in a few lines of JSX** | `react/rows.test.tsx`; `examples/examples/basic-line.spec.ts` and the other nine basics; the first page's code in `site/tests/snippets.test.ts` |
| **Performance as a report**, with uPlot and lightweight-charts as the streaming baselines | `apps/perf/harness/src/perf/streaming.perf.ts` (the comparison, local only) and the other fifteen `*.perf.ts`; `tests/perf-trace-reader.test.ts` (the frames are read correctly from a trace), `tests/perf-gpu.test.ts`; that it stays a report: `site/tests/ci-workflow.test.ts` (no perf, size or bench step in CI, no `size-budgets.json`) and the [budget search](#no-budget-anywhere) below. The numbers: [`performance.md`](performance.md) |

The gallery adds one layer of its own: `examples/visual.spec.ts` compares the basics and the
styling recipes, in each theme, with golden screenshots made in CI's Playwright image
(`examples/shared/e2e/screenshots/react/`, 72 images; `examples/shared/tests/visual.test.ts`
keeps the list and the images in step with the gallery).

## The final reports

All on the software GPU, on 9 December 2026.

- **The perf matrix, narrowed** ([`performance.md`](performance.md#epic-25-issue-24-the-final-rerun-narrowed)).
  The full matrix takes close to three hours, so the last Issue ran again only what the Epics
  after it could have changed: `line-1m`, `scatter-300k`, `streaming`, `streaming-tail` and
  `bars-2k` with two repeats, and the twelve small pages with one (76 minutes in all, working
  tree on `93747a3`). `bars-20k`, `gpu-marks`, `line-1m-area`, `line-1m-canvas`, `line-10m`,
  `scatter-1m`, `scatter-5m` and `scatter-10m` are carried over from the run of Epic #16
  (decision 170, working tree on `acc22cf`), and `hover-crosshair` from Epic #12. Of the 128 cases
  run again, six are worse than the best other library, as before: hover over the million-point
  line unthrottled (2 dropped frames against 0), hover over 2 000 bars at 1× and 4×, the stream
  with the whole window in view at 1× (every tick shown, with frames dropped in software
  raster), and two rows of the tail view. Nothing the later Epics added shows in a frame.
- **The streaming comparison** (same section). On a line of a million points taking 100 more
  every 100 ms, Fragiola and uPlot both present every tick, with the whole window in view and on
  the tail, unthrottled and at 4× CPU; lightweight-charts and ECharts do not at that size. The
  first render at 4× CPU stays slower than uPlot's, and is open.
- **`pnpm size`** ([`data/size.json`](data/size.json)), the first report of the v1 packages (the
  tracked file was still the proof of concept's): the core 59.9 KB gzipped (206.1 KB minified),
  51.9 KB as a line chart uses it; `/canvas` 24.1 KB, `/webgl` 20.7 KB, `/worker` 21.6 KB (6.5 KB
  on the worker's side); the adapter with the core 74.3 KB, 112.2 KB with every entry. Beside
  them, bundled the same way: uPlot 24.2 KB, Recharts' line chart 144.9 KB, ECharts' tree-shaken
  line chart 208.7 KB and 420.5 KB whole.
- **`pnpm bench`** ([`data/core-bench.json`](data/core-bench.json)): the core's own steps, in
  node. Min-max downsampling of 3 × 1 M points over the full range takes 23.6 ms from the values
  and 3.9 ms with the block index (built once per series in 14.6 ms); a frame's core work on a
  zoom is 6.4 ms; 10 000 nearest-point queries on 300 k scatter points take 83.6 ms after a 5.5 ms
  index build.

## The final check

Run locally on 9 December 2026, on the Epic #38 branch, after its last Issue:

| command | result |
| --- | --- |
| `pnpm check` | green (Biome, `check:layout`, `check:schemas`, `check:commands`) |
| `pnpm typecheck` | green, every workspace |
| `pnpm test` | 2 024 tests in 164 files, all passing |
| `pnpm build` | green, with the declarations check |
| `pnpm check:package` | green: both tarballs pass `publint`, `attw` and the smoke app |
| `pnpm e2e` | the playground: 381 passing; the examples: 352 passing, with the 72 visual tests skipped outside the image. See the note below |
| `pnpm site:export --base /charts --out <dir>` | green: 62 pages, the embed with 33 examples |
| the visual layer, in `mcr.microsoft.com/playwright:v1.65.1-noble` (`pnpm --filter examples-react visual`) | 72 passing against the committed screenshots |

One note on `pnpm e2e` on this machine: with the playground's four local workers, one case of
`apps/playground/e2e/src/alignment/webgl-alignment.test.ts` (a dense WebGL line zoomed in forty
wheel steps, on the software GPU) ran out of the default 30 s while other work loaded the machine.
The case is now marked slow (`test.slow()`: three times the time, the same steps and the same
assertions), and the suite passes as one command with four workers.

### Nothing comes from a reference

The thirteen references of [`AGENTS.md`](../../AGENTS.md#provenance) are read for behaviour only.
Four searches, run on the tracked files of this branch:

1. **Whole files.** The SHA-1 of every tracked file (binary images, the lockfile and the reports'
   JSON left out) was looked up among the SHA-1 of every source, style, markup, document and
   licence file of the reference checkouts (`echarts`, `echarts-gl`, `uPlot`,
   `lightweight-charts`, `deck.gl`, `d3`, `d3-modules`, `plot`, `visx`, `recharts`, `mui-x`,
   `highcharts`, `data-navigator`, `wai-aria-practices`; `node_modules` and `.git` skipped).
   **Result: 0 identical files** among 912 tracked files and 42 785 reference files.
2. **Distinctive lines.** Every line of a tracked code file with 48 characters or more and 24
   letters or more, whitespace collapsed, that is not an import, an export list, a comment or
   markup, was looked up among the lines of every code file of the same checkouts.
   **Result: 23 of 13 682 distinctive lines** are also in a reference, in 20 files, and each is a
   platform idiom that any program writes the same way, not a passage: `context.clearRect(0, 0,
   canvas.width, canvas.height);`, `const canvas = document.createElement("canvas");`,
   `const onPointerMove = (event: PointerEvent) => {`, `const sorted = [...values].sort((a, b) =>
   a - b);`, `if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {`, `let timer:
   ReturnType<typeof setTimeout> | undefined;`, a `setTimeout` promise, a `ResizeObserver`
   callback, a `URLSearchParams` of the page's query, an `Rgba` tuple type, the Box-Muller
   formula of the seeded datasets, and two lines of the civil-date arithmetic in
   `time-zone/epoch-day.ts` (adapted from Fragiola's Calendar, as its header says; the same
   published formula appears in MUI X). No file shares more than two lines, and no two shared
   lines are adjacent in a reference.
3. **Licence headers and names.** `git grep` for the references' licence and copyright strings
   (`Licensed to the Apache`, `Apache License`, `BSD-3`, `ISC License`, `@license`,
   `SPDX-License`, `Copyright (c)`, `Highsoft`, `Mike Bostock`, `Leon Sorokin`, `TradingView`,
   `Uber Technologies`, `vis.gl`, `Airbnb`, `Recharts Group`, `Material-UI`, `Observable, Inc`,
   `Frank Elavsky`, `W3C`) outside `docs/` and `AGENTS.md`: the only hits are the three `LICENSE`
   files, "Copyright (c) 2026 Mauro de Souza". Inside `docs/` and `AGENTS.md` the names appear in
   the provenance table and the surveys, as what was studied.
4. **Dependencies and imports.** The core declares no dependency; the adapter declares the core,
   and `react` and `react-dom` as peers. `echarts`, `echarts-gl`, `uplot`, `lightweight-charts`
   and `recharts` are devDependencies of `apps/perf` only, and no other reference package is
   installed anywhere. An import of any reference package (`echarts`, `zrender`, `uplot`,
   `lightweight-charts`, `d3*`, `@observablehq/plot`, `@visx/*`, `recharts`, `@mui/x-charts*`,
   `highcharts`, `data-navigator`, `deck.gl`, `@deck.gl/*`, `@luma.gl/*`) exists only under
   `apps/perf`; outside it the names appear as strings in `scripts/size.ts` (the sources it
   bundles for the size report, resolved from `apps/perf`) and in `tests/dependencies.test.ts`
   (the test that keeps it so).

Code that does come from elsewhere is Fragiola's own, and says so in its header
(`// From <Project> (fragiola/<repo>, <path>), same author and licence.`): the examples
infrastructure and the site export from Pivot Table, Query Builder and Calendar, the time-zone
math and `typedChart` from Calendar, the layout and package checks and two adapter utilities from
Dockable.

### No budget anywhere

`git grep` over the tracked files (the lockfile and the reports' JSON left out), each hit read:

| search | hits | what they are |
| --- | --- | --- |
| `size-budgets`, `maxSize`, `size-limit`, `bundlesize`, `bundlewatch` | one | `site/tests/ci-workflow.test.ts` asserts that `size-budgets.json` does **not** exist |
| `budget` | code: the canvas, WebGL and worker painters, `run-when-idle`, the scatter index, the harness; prose: `AGENTS.md`, the decisions and the reports | In the code it is a **time slice of work**, never a limit on a result: how long a painter draws before it yields the frame (`CHUNK_BUDGET_MS`, `STEP_BUDGET_MS`, `UPLOAD_BUDGET_MS`), the points a gesture step draws before it samples (`stepBudget`), the browser's `IdleDeadline` as `IdleBudget`. Their tests drive a fake clock and assert what is drawn, not how long it took. In the harness, `budget` is that same step figure copied into the report, and a comment naming RAIL. In the prose every hit says there is none ("a report, not a budget"). `scripts/size.ts`: "nothing here is a budget or a limit, nothing is asserted" |
| `threshold` | `downsample-lttb.ts`, `bin-values.ts`, `progressive-scatter.ts` and their tests; four documents | Algorithm parameters: LTTB's bucket count, a histogram's bin edges, the point count from which the canvas paints a scatter in chunks. None compares a measurement |
| `toBeLessThan(` and `toBeLessThanOrEqual(` | 166, in 61 files | None is on a time, a frame rate or a size. Read one by one where the line names a quantity that could be one: the alignment suites bound a **distance in device pixels** (`centreOffset.p95 ≤ 1`: the percentile is over pixel columns, not frames); `frame-pipeline.test.ts` and `gesture-scatter.test.ts` bound **counts of drawn rectangles and points**; the tick tests bound **gaps and counts of ticks**; the rest are geometry, counts and orderings. No test file reads `performance.now()` or `Date.now()` |
| perf, size or bench in CI | none | `.github/workflows/ci.yml` runs no `pnpm perf`, `pnpm size` or `pnpm bench`; `site/tests/ci-workflow.test.ts` fails if one is added |

The visual layer's `maxDiffPixels: 64` (`examples/shared/e2e/config.ts`) is a tolerance of an
image comparison, for a rasteriser that rounds an edge the other way on another CPU. It measures
no time and no size.

### Changesets

The packages are one `fixed` group (`"fixed": [["@fragiola/*"]]` in `.changeset/config.json`), so
they version together. `pnpm changeset status` reads the 46 changesets as one minor
bump of every package, from `0.0.0` to `0.1.0`:

| area | changesets |
| --- | --- |
| The packages | `initial-packages` |
| Core math | `core-math-scales-and-ticks`, `core-math-bars-and-bands`, `core-math-curves`, `core-math-stacks`, `core-math-webgl-unsupported`, `stack-on-log-axis`, `points-on-band-axis` |
| Defaults, formats and streaming | `great-defaults-inference`, `format-entry`, `format-axis-ticks-zone`, `streaming-append` |
| Model and engine | `typed-model-api`, `engine-sync-gestures-sizing`, `model-engine-review-fixes`, `life-cycle-fixes` |
| Painters | `canvas-painter-bars-points-device-pixels`, `webgl-worker-every-mark`, `webgl-line-levels` |
| React | `core-parts-support`, `react-parts-v1`, `rows-and-default-parts`, `points-skip-missing-values` |
| Accessibility | `structured-navigation`, `data-table-cues-summary` |
| The API cleanup | `v1-api-cleanup` |
| The hardening (Epic #38) | `model-api-hardening`, `scales-axes-geometry-hardening`, `interaction-edges-hardening`, `painters-hardening`, `command-descriptions`, `hardening-review-fixes` |
| The Vue adapter (Epic #43) | `adapter-rules-in-core`, `vue-adapter-svg-layer`, `data-table-rules-in-core`, `vue-adapter-entries`, `vue-root-mount-silent`, `vue-live-region-repeat` |
| The Angular adapter (Epic #47) | `angular-adapter-svg-layer`, `angular-adapter-entries`, `angular-data-table-sort-render` |
| The Svelte adapter (Epic #51) | `root-held-in-core`, `axis-value-text-in-core`, `svelte-adapter-svg-layer`, `svelte-adapter-entries`, `svelte-listeners-untracked` |

Thirty-five are `minor` and eleven `patch`; nine name one package only (`core-parts-support`,
`core-math-webgl-unsupported` and `model-engine-review-fixes` the core, `react-parts-v1` and
`points-skip-missing-values` the React adapter, `angular-data-table-sort-render` the Angular one,
`svelte-adapter-svg-layer`, `svelte-adapter-entries` and `svelte-listeners-untracked` the Svelte
one), which the fixed group bumps with the others. `points-skip-missing-values` is Epic #25's last: the
data table example drew a station's lost reading, and `Chart.Points` gave it an element with a
`NaN` coordinate. `command-descriptions` is Epic #38's last: the command and schema descriptions
the docs read found stale.

## The hardening (Epic #38)

The follow-up lists of the v1 Epics were triaged: a correctness or accessibility defect, an API
shape that would break after a release, or a docs fault entered; new features and perf
investigations stayed in the maintainer's list.

| Issue | what changed (decision) | tests |
| --- | --- | --- |
| #33 Model API | the payload validated again whenever a middleware ran; `middleware_error` in a batch carries its step; `can` / `check` never call `createId`; `selection.remove`, `selection.toggle`; `point.focus` bounded by the data; `axis.set` refits the zoom; `ChartInteraction.follow`; `hover-at-value` keeps its values; stacked bars on a log axis refused at the document; `data.revision(id)` per series; `windowRows` ends at the last row in view (191) | `core/commands/*`, `core/model/*`, `core/data/create-chart-data.test.ts`, `core/table/window-rows.test.ts` |
| #34 Scales, axes, geometry | an axis `reversed` field, band y axes top-down by default; log axes pan by ratio; a band's middle is where it is drawn; `createCartesian` takes a `LogScale`; `scope="axis"` leaves out series that miss the place; `inPlot` on a zero-area plot; `pointsInBrush` on stacks; `downsampleLttb` honours `margin` and `connectGaps` (192) | `core/scale/*`, `core/engine/*`, `core/hit/*`, `core/downsample/*`; the alignment cases in `playground/alignment` on every painter |
| #35 Interaction edges | brush handle keys over the whole extent, one step apart, `data-outside`, band snapping; the brush body drags and can be a slider (`focusable`); the tooltip re-measures itself; a remap's unrunnable entries dropped; horizontal bars walked in screen order; the data table's row, sort and header edges; `appendJoin` (193) | `react/brush.test.tsx`, `react/data-table.test.tsx`, `core/keyboard/*`, `core/table/*`; `examples/examples/zoom-pan-brush.spec.ts`, `horizontal-bars.spec.ts`, `data-table.spec.ts` |
| #36 Painters | `light-dark()` by the canvas' `color-scheme`; no colour skipped silently; WebGL draws dashes; `MarkStyle.dash`; streaming WebGL uploads write only the tail; the worker and canvas leaks closed (194) | `core/canvas/*`, `core/webgl/*`, `core/worker/*`; `playground/alignment` (dashes and `light-dark()` across painters) |
| #37 Docs, examples, tooling | every page of `site/docs` read against the code and corrected (the announcement kinds on one page, `layouts-and-marks` and `marks` cut to v1's scope); every React module of the pages rendered once; `fieldsOf` reads unions and nested utility types; examples `brush-select` and `typed-rows`; a Playwright run reuses a server on its port only when asked (`E2E_REUSE_SERVER=1`); `pnpm --filter examples-react visual` runs the visual layer in CI's image; `/format` in `pnpm size`; CI's `Trigger www build` | `site/tests/snippets.test.ts`, `site/tests/docs-reference.test.ts`, `site/tests/ci-workflow.test.ts`, `tests/ports.test.ts`, `examples/shared/tests/visual.test.ts`; `examples/examples/brush-select.spec.ts`, `typed-rows.spec.ts` |

CI runs on pull requests and manual runs as before; a push to `main` runs only `Trigger www build`,
a `repository_dispatch` `project-updated` (slug `charts`) to fragiola/www with the
`WWW_DISPATCH_TOKEN` secret, skipped without it (`site/tests/ci-workflow.test.ts` holds both).

## The Vue adapter (Epic #43)

The second adapter, written after the hardening and before the first release. The React adapter
defines the behaviour; the rules both need moved into the core (decisions 197 and 198: the root,
the part geometry, the data table's columns, sort and rows), React refactored onto them with its
behaviour unchanged, and the Vue package renders and wires only.

| guarantee | tests |
| --- | --- |
| Every part, composable and entry of React's, with the same `data-*`, ARIA, keys and state | `vue/parts.test.ts`, `vue/root.test.ts`, `vue/composables.test.ts`, `vue/entries.test.ts`, `vue/data-table.test.ts`, `vue/format.test.ts`, `vue/a11y.test.ts`; `site/tests/docs-reference.test.ts` (every React part and hook has its Vue counterpart, named on the Vue page) |
| The primitive contract: unstyled, no text, no colour | `vue/contract.test.ts`; `examples/vue/tests/examples.test.ts` and `themes.test.ts` (no class in a `.vue`, React's `styles.ts`, no fixed colour) |
| Fine-grained renders: a hover or a zoom renders only what changed | `vue/render-counts.test.ts` |
| Canvas, WebGL and the worker under the Vue bundler, agreeing with SVG | `vue/painters.test.ts`; `pnpm check:package` (the Vue smoke app draws from every entry and starts its worker); `examples/examples/scatter-canvas.spec.ts`, `scatter-webgl.spec.ts`, `scatter-worker.spec.ts`, `scatter-1m.spec.ts`, `line-1m.spec.ts` run against the Vue embed |
| The typed ids under `vue-tsc` | `vue/types/chart.vue`; `examples/vue/src/examples/typed-ids/typos.ts` |
| A server render | `vue/server.test.ts`; every prop-less Vue module of the docs, rendered by `site/tests/snippets.test.ts` |
| The 33 examples, the shared e2e in five themes, axe clean, in an iframe and in forced colours | `examples/shared/e2e` run by `examples/vue/playwright.config.ts` (Vue is in `COMPLETE_FRAMEWORKS`: a missing example fails) |
| The look | 72 golden screenshots in `examples/shared/e2e/screenshots/vue/`, made in CI's Playwright image (`pnpm --filter examples-vue visual`): pixel-identical to React's |
| The site export lists Vue | `site/tests/contract.test.ts` (the export in memory, both manifests), `pnpm site:export` and www's own validator |

CI runs the Vue examples as a second job of the examples matrix; a change under `packages/vue`
or `examples/vue` runs only it (`scripts/e2e-suites.ts`). What stays open for Vue is what stays
open for React below; Angular and Svelte reuse the multi-framework docs and CI set here.

## The Angular adapter (Epic #47)

The third adapter, on the multi-framework docs and CI the Vue Epic set. The rules it needs were
already in the core (decisions 197 and 198); the Angular package renders and wires only
(decisions 201 and 202). Angular 22 without zone.js: each part is a standalone directive (a
component with an attribute selector where it has default content) on the app's own element.

| guarantee | tests |
| --- | --- |
| Every part, injection function and entry of React's, with the same `data-*`, ARIA, keys and state | `angular/parts.test.ts`, `angular/root.test.ts`, `angular/inject.test.ts`, `angular/entries.test.ts`, `angular/data-table.test.ts`, `angular/format.test.ts`, `angular/rows.test.ts`, `angular/a11y.test.ts`; `site/tests/docs-reference.test.ts` (every React part and hook has its Angular counterpart, named on the Angular page) |
| The primitive contract: unstyled, no text, no colour | `angular/contract.test.ts`; `examples/angular/tests/examples.test.ts` and `themes.test.ts` (no class in a template, React's `styles.ts`, no fixed colour) |
| Canvas, WebGL and the worker under the Angular bundler, agreeing with SVG | `angular/painters.test.ts`; `pnpm check:package` (the Angular smoke app, checked by `ngc`, draws from every entry and starts its worker); `examples/examples/scatter-canvas.spec.ts`, `scatter-webgl.spec.ts`, `scatter-worker.spec.ts`, `scatter-1m.spec.ts`, `line-1m.spec.ts` run against the Angular embed |
| The typed ids under strict templates | `angular/types/chart.ts`; `examples/angular/src/examples/typed-ids/typos.ts`. The root's inputs, two-way bindings and outputs and the injection functions given the registry are typed; a part's own `axisId` or `seriesId` is not (Angular gives a directive no type from its root) |
| The 33 examples, the shared e2e in five themes, axe clean, in an iframe and in forced colours | `examples/shared/e2e` run by `examples/angular/playwright.config.ts` (Angular is in `COMPLETE_FRAMEWORKS`: a missing example fails) |
| The look | 72 golden screenshots in `examples/shared/e2e/screenshots/angular/`, made in CI's Playwright image (`pnpm --filter examples-angular visual`): 70 pixel-identical to React's, the two with a tooltip open a few pixels apart (as Vue's are) |
| The docs' Angular code | every titled Angular module of the pages compiled by `ngc` with strict templates in `site/tests/snippets.test.ts`, which requires an Angular block wherever a page shows React's; `html` template fragments are not compiled, and no Angular module is rendered (the package does not render on a server) |
| The site export lists Angular | `site/tests/contract.test.ts`, `pnpm site:export` and www's own validator |

CI runs the Angular examples as a third job of the examples matrix; a change under
`packages/angular` or `examples/angular` runs only it (`scripts/e2e-suites.ts`). Two differences
from React stay by design: the series-level focus indicator is its own element
(`<rect chartFocusIndicator>` beside the `circle`), and a class that follows a series' state goes
on the app's own element inside the series' template (`itemClass` is a plain value).

## The Svelte adapter (Epic #51)

The fourth adapter, on the multi-framework docs and CI the Vue Epic set. Two more rules moved into
the core so every adapter shares them (`chartRoot.next`, what a root holds between renders, and
`axisValueText`, which closes the value-format duplication of decisions 200 and 204); the Svelte
package renders and wires only (decisions 205 and 206). Svelte 5 in runes mode, built by
`@sveltejs/package`, server-rendered like Vue.

| guarantee | tests |
| --- | --- |
| Every part, rune and entry of React's, with the same `data-*`, ARIA, keys and state | `svelte/chart.test.ts`, `svelte/root.test.ts`, `svelte/runes.test.ts`, `svelte/axes.test.ts`, `svelte/marks.test.ts`, `svelte/overlays.test.ts`, `svelte/entries.test.ts`, `svelte/data-table.test.ts`, `svelte/format.test.ts`, `svelte/a11y.test.ts`, `svelte/render-counts.test.ts`; `site/tests/docs-reference.test.ts` (every React part and hook has its Svelte counterpart, named on the Svelte page) |
| The primitive contract: unstyled, no text, no colour | `svelte/contract.test.ts`; `examples/svelte/tests/examples.test.ts` and `themes.test.ts` (no class in the markup, React's `styles.ts`, no fixed colour) |
| Server rendering | `svelte/server.test.ts`; every docs component without props rendered by `svelte/server` in `site/tests/snippets.test.ts` |
| Canvas, WebGL and the worker under the Svelte bundler, agreeing with SVG | `svelte/painters.test.ts`; `pnpm check:package` (the Svelte smoke app, checked by `svelte-check`, draws from every entry and starts its worker); `examples/examples/scatter-canvas.spec.ts`, `scatter-webgl.spec.ts`, `scatter-worker.spec.ts`, `scatter-1m.spec.ts`, `line-1m.spec.ts` run against the Svelte embed (its Vite worker gets the Svelte plugin) |
| The typed ids | `svelte/types/chart.svelte` and `errors.ts` under `svelte-check`; `examples/svelte/src/examples/typed-ids` |
| A command run in the app's own `$effect` | `svelte/runes.test.ts`, and the brush-select example's spec, which failed while the root's listeners were tracked inside that effect |
| The 33 examples, the shared e2e in five themes, axe clean, in an iframe and in forced colours | `examples/shared/e2e` run by `examples/svelte/playwright.config.ts` (Svelte is in `COMPLETE_FRAMEWORKS`: a missing example fails) |
| The look | 72 golden screenshots in `examples/shared/e2e/screenshots/svelte/`, made in CI's Playwright image (`pnpm --filter examples-svelte visual`): 70 pixel-identical to React's, the two with a tooltip open identical to Vue's and Angular's |
| The docs' Svelte code | every titled Svelte module of the pages checked by `svelte-check` (warnings as errors) in `site/tests/snippets.test.ts`, which requires a Svelte block wherever a page shows React's |
| The site export lists Svelte | `site/tests/contract.test.ts`, `pnpm site:export` and www's own validator |

CI runs the Svelte examples as a fourth job of the examples matrix; a change under
`packages/svelte` or `examples/svelte` runs only it (`scripts/e2e-suites.ts`). One difference
from React stays by design: a `sort` given to `Chart.DataTable` without `bind:` shows a press until
the app passes another value (Svelte's rule for a prop a component writes; decision 206).

## What stays open

Summarised from the maintainer's local list by theme. None of it is promised here.

- **Chart types.** The other ten families of the catalogue (statistical, financial, matrix,
  polar, hierarchy, flow, network, geographic, 3D and the rest) exist in the proof of concept and
  come as opt-in subpaths, each with its own Epic. Cartesian types beyond the four marks (range
  marks, waterfall, bubble, error bars and others), annotations and reference lines, export, and
  the three needs the catalogue left open (animation, text measurement, raster images).
- **Scales and axes.** Bars on a time axis by interval, tick alignment of a second value axis, a
  `weekStart` option, more time intervals, horizontal areas, long-format rows for bars.
- **Streaming.** Some paths still cost the whole series per append: the WebGL and worker uploads
  of derived series, the big-scatter grid, stacked series, unsorted x. The table's join is rebuilt
  on every data change.
- **Painters.** WebGL lines fall back from their level of detail for a whole view; worker lines
  are posted every frame and worker bars are not drawn; canvas bars at volume have no merge of
  sub-pixel bars; a `<meta name="color-scheme">` does not reach a canvas' `light-dark()` (the app
  sets `color-scheme` in CSS).
- **Interaction.** Kinetic pan; a `chart.load` command; typed row fields.
- **Model API.** `CommandEvent.payload` and a batch step's payload are the caller's, not the one a
  middleware replaced (documented as it is).
- **Accessibility.** What the screen reader pass decides (below); the series-level focus
  indicator is the series' extent, not its outline; bars have no cue beside colour (a line and an
  area's edge have a dash, points a shape).
- **Performance, as open causes.** Hover over a canvas drops frames in a two-mode pattern with no
  known cause; the React first render is slower than uPlot's; every WebGL number is from a
  software GPU.
- **Adapters and reach.** Sonification, Fragiola UI registry blocks for charts (the React, Vue,
  Angular and Svelte adapters are done: Epics #43, #47 and #51).
- **Docs.** Every page was read line by line against the code by agents in Epic #38 and is
  verified by tests (compiled, run, React, Vue and Svelte modules rendered, Angular's compiled,
  reference tables checked against the source); the human read is left for the maintainer.

## Waiting for a person

Three things no agent can do.

1. **The real-GPU performance run** ([`docs/perf-gpu.md`](../perf-gpu.md)). It opens a visible
   Chrome on the machine's GPU for hours; an agent never starts it. The runs that decide
   something:

   ```sh
   pnpm perf:gpu scatter-5m scatter-10m   # from which size WebGL is the painter for scatter
   pnpm perf:gpu gpu-marks                # the WebGL line and area programs, never measured on hardware
   pnpm perf:gpu bars-volume              # WebGL bars at 2 000 and 20 000 beside ECharts' large bars
   pnpm perf:gpu hover-crosshair          # the hover frames dropped over a canvas (cause A)
   ```

   `pnpm perf:gpu` alone runs every scenario. Afterwards "which renderer when" in
   [`performance.md`](performance.md#which-renderer-when), and the docs page written from it, are
   updated with what the run shows.
2. **The screen reader pass** ([`docs/screen-reader-pass.md`](../screen-reader-pass.md)): NVDA
   with Firefox and Chrome, VoiceOver on macOS and iOS, TalkBack on Android, on `/a11y-line` and
   `/a11y-scatter`. It decides three open questions, the plot's role (`group` or `application`)
   among them.
3. **The touch pass on real devices** ([`docs/touch-devices-pass.md`](../touch-devices-pass.md)):
   pinch, touch pan, tap, the touch brush and its handles on a phone and a tablet. They are
   tested with synthetic pointer events only.

## After the maintainer validates

As in every Fragiola library ([`docs/releasing.md`](../releasing.md)): the stubs and `npm trust`
before the first Version Packages PR is merged.
fragiola.com already lists Charts (fragiola/www#142) and CI's `Trigger www build` job refreshes it
on every push to `main`, so the site shows `main` for the validation itself.

1. `.github/workflows/release.yml`: the Version Packages pull request from the changesets, then
   the packages built, packed with pnpm (it applies the dist-only `publishConfig.exports`),
   checked as packed (`scripts/check-package.ts --tarballs`) and published through npm trusted
   publishing. It is in the repository.
2. the manual `0.0.0` stubs of the five packages on npm, and `npm trust` for the release workflow:
   the maintainer's steps, never an agent's ([`docs/releasing.md`](../releasing.md), *The first
   release*).
