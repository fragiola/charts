# Charts

**Headless, accessible and fast** charts. A framework-free core computes everything but pixels
(scales, ticks, downsampled series, geometry, hit-testing, keyboard targets, interaction state);
painters draw its view in SVG, on a canvas, in WebGL or in a worker; the React, Vue, Angular and
Svelte adapters give the same unstyled `Chart.*` parts. It ships behaviour, accessibility and composable primitives. It ships
**no CSS, no colours, no icons, no rendered tooltip or legend look and no text**: every word a
user reads or hears is the app's.

v1 is the **cartesian family**: line, area, bar and scatter on time, linear, log and band scales,
with the types built on them: range areas, floating bars and waterfalls (`fields.base`), the `rule`
kind (lollipop, dumbbell, error bars), bubbles, streamgraphs, bump and slope charts, horizontal
lines and areas, and sparklines as a recipe ([`series-types`](site/docs/guides/series-types.mdx)).
The other families of the catalogue come later, each as an opt-in subpath
([`docs/reports/production-scope.md`](docs/reports/production-scope.md)).

Its origin is the maintainer's proof of concept ([Provenance](#provenance)). Its architecture is
Fragiola's (`../guidelines`), shared with Dockable (`../dockable`, the reference implementation)
and Flow (`../flow`: a viewport as a transform, pan and zoom gestures).

| workspace | name | contains | depends on |
| --- | --- | --- | --- |
| `packages/core` | `@fragiola/charts` | scales, ticks, time zones, downsampling, transforms, geometry, hit-testing, the data store, the model (model API) and its JSON Schemas, the engine (measure, gestures, keyboard, view, the `ChartLayout` a family plugs in), the render pipeline (mark buffers, the viewport as a `ViewTransform`, one buffer index, marks on demand); the opt-in painters at `/canvas`, `/webgl` and `/worker` | nothing at runtime |
| `packages/react` | `@fragiola/charts-react` | the `Chart.*` primitives over the core's view (with the keyboard parts: focus indicator, live region, data table), the part hooks, and the whole core re-exported; the painter components at `/canvas`, `/webgl`, `/worker` | the core; peers `react`, `react-dom` (^19) |
| `packages/vue` | `@fragiola/charts-vue` | the same `Chart.*` primitives and painter components in the Vue idiom (`as` and the `#render` slot, scoped slots, `v-model`, events), the composables (the hooks' names), and the whole core re-exported | the core; peer `vue` (^3.5) |
| `packages/angular` | `@fragiola/charts-angular` | the same primitives as standalone directives on the app's own elements (Angular 22, zoneless, `OnPush`; `CHART` lists them), item templates for the children functions, `state` signals, two-way bindings and outputs, the injection functions (`injectChart…`, the hooks' counterparts), the painter directives, and the whole core re-exported; built by ng-packagr | the core; peer `@angular/core` (^22) |
| `packages/svelte` | `@fragiola/charts-svelte` | the same primitives and painter components in Svelte 5 runes (the `render` and `children` snippets, `class` / `style` as functions of the state, `bind:` and lowercase `on…` callbacks, `bind:painter`), the runes (the hooks' names, read through `current` or `{ state, props }`), `typedChart`, and the whole core re-exported; built by `@sveltejs/package` | the core; peer `svelte` (^5.29) |
| `fixtures/datasets` | `charts-datasets` (private) | seeded synthetic data: random walks, clustered scatter (300 k to 10 M points), small categorical sets | none |
| `apps/playground` | private | the dev app (`pnpm dev`): scenarios at `/<scenario>`, and its Playwright suite (`e2e/`: behaviour, contract, alignment, accessibility) | the packages, the datasets |
| `apps/perf` | private, local only | the same scenarios in ECharts, ECharts GL, uPlot, lightweight-charts and Recharts, and the performance harness (presented frames read from a Chromium trace); never in CI | the baseline libraries, as its devDependencies only |
| `examples/shared`, `examples/react`, `examples/vue`, `examples/angular`, `examples/svelte`, `site` | private | the examples (metadata in six levels, five themes, embed protocol, shared Playwright specs and the golden screenshots, one set per framework, made and compared only in CI's Playwright image), the React, Vue, Angular and Svelte embed apps (the same 33 examples, one `styles.ts` and `_kit` for all), and the pages exported for fragiola.com (every adapter's code in its `<Framework>`) | |

## Non-negotiable rules

Decided in the POC's planning and in Epic #5. Changing one is a decision for the maintainer, not
an implementation detail. The decisions behind them are in [`docs/decisions.md`](docs/decisions.md)
(1–111 from the POC, then this repository's).

1. **Names.** Packages `@fragiola/charts` (core), `@fragiola/charts-react`,
   `@fragiola/charts-vue`, `@fragiola/charts-angular` and `@fragiola/charts-svelte`; repo `fragiola/charts`; fragiola.com slug `/charts`; www `devUrl`
   `http://localhost:5201`. Every adapter's namespace `Chart`; core creators `createChartModel`, `createChartData`, `createChartEngine`.
   Every element a part renders carries `data-charts-part`; series parts carry `data-series-id`
   and `data-series-index`, point parts `data-index`, axis parts `data-axis-id`. Tokens for
   painted parts are `--charts-*`.
2. **The core is renderer-agnostic and framework-free.** It never decides how a mark looks. SVG,
   canvas, WebGL and the worker painter draw the same view; none changes what the core computes,
   and **the library never switches renderer by itself**: the app picks one per chart
   ([which renderer when](docs/reports/performance.md#which-renderer-when)). A chart family is a
   `ChartLayout` the one engine runs.
3. **The Fragiola core rules**, enforced by `packages/core/tests/guard.test.ts`:
   - zero runtime dependencies;
   - no framework import;
   - no global `document`, `window`, `requestAnimationFrame`, `ResizeObserver` (only through an
     injected host or the root's `ownerDocument.defaultView`);
   - style written only in `src/engine/structural-style.ts`, and only the properties it pins;
   - no `any` in exported declarations.

   The core also writes no CSS class name and no text: that is held by the contract tests of
   rule 4 (the adapter's unit contract and the playground's contract e2e), not by the guard.
4. **The headless primitive contract** (`../guidelines/components/primitives.md`), the same in
   every adapter, each in its framework's idiom (React defines the behaviour; Vue's forms are in
   `site/docs/api/vue.mdx`, Angular's in `site/docs/api/angular.mdx`, Svelte's in
   `site/docs/api/svelte.mdx`):
   - one namespace (`Chart.*`) and part hooks (`{ state, props }`; composables in Vue; in
     Angular, a directive per part listed in `CHART`, and injection functions; runes in Svelte);
   - `render`, never `asChild` (in Vue, `as` and the `#render` slot; in Angular, the part is a
     directive on the app's own element; in Svelte, the `render` snippet); `ref` as a prop
     (`bind:ref` in Svelte); forwarded props, internal handlers first;
   - `className` and `style` as a value or a function of the state (in Vue and Angular, plain
     `class` and `style`, the state on `data-*`, in the slots in Vue and in the part's `state`
     signal in Angular; in Svelte, `class` and `style` as a value or a function of the state);
     inline style structural only;
   - state only through `data-*` and ARIA, booleans present or absent;
   - **no text and no accessible names of its own.** A value formatted by `Intl` with the app's
     locale and time zone (a tick's number or date) is data, not library text; words, names,
     summaries and announcements are the app's. Announcements are typed **records** the app's
     formatter turns into text in the live region part.
   - a contract test proves every part renders unstyled.
5. **The model API for interaction state** (`../guidelines/architecture/model-api.md`):
   immutable JSON state, a versioned document (`version: 1`) with its published JSON Schema;
   commands through a bus (`<entity>.<verb>`), results never throw; `run`, `can`, `check`, `get`,
   `is`; `use`, `subscribe`, `dispatch` (untrusted JSON); `get("commands")` with every command's
   JSON Schemas. The engine holds view state and changes the model only by commands.
6. **Data is not model state.** Series values live in typed arrays in a data store keyed by
   series id (`createChartData`); the model holds descriptors and interaction state. A reference
   into the data is `{ seriesId, index }`, which the app remaps when it replaces data. A saved
   chart is its document plus the app's data beside it.
7. **Zoom and pan run no layout.** Marks are buffers in a layout space, the viewport is a
   transform, hits come from one spatial index, and a gesture step reads no values. Tests count
   this; they are behaviour, not budgets.
8. **Opt-in is a subpath entry**, never a feature registry: the painters (`/canvas`, `/webgl`,
   `/worker`) and `/format`, later the families. The main entry never imports one (an
   import-graph test). The keyboard, the announcements and the data table stay in the main
   entry: accessibility is not optional.
9. **Layers stack in document order** (`Chart.Layer`, a canvas, `Chart.Plot`): no `z-index` API.
   Everything accessible lives in the DOM layer over the marks, so keyboard and screen reader
   support are the same on every renderer.
10. **Painted parts are styled from CSS custom properties** on their element (token mode, read
    once per theme change), or by a paint function. No colour is ever a default of the library.
11. **Nothing is copied from the references** ([Provenance](#provenance)): every algorithm is
    written fresh from the behaviour described and tested.
12. **Light and fast is a habit, not a number**
    (`../guidelines/architecture/size-and-performance.md`): no duplication, no heavy logic where
    simple logic works, everything tree-shakeable, work proportional to the change. There are
    **no size or timing budgets, targets or gates**: nothing fails, stops or blocks a change
    because of a package's size or a measured time, and an agent never asks to raise one.
    `pnpm size`, `pnpm bench`, `pnpm perf`, `pnpm perf:gpu` and `pnpm perf:profile` write
    **reports**; no test asserts a time or a size and none of them gates CI.
13. **App policy stays in the app.** Undo, persistence, URL state, translations, announcement
    text and summaries are example code (`_kit`), never package code.
14. **Released on npm only by `.github/workflows/release.yml`** ([Releasing](#releasing)): the
    Version Packages PR, then npm trusted publishing (OIDC, provenance, no token) of the tarballs
    `check-package --tarballs` checked. Nobody publishes by hand but the maintainer's first `0.0.0`
    stubs ([`docs/releasing.md`](docs/releasing.md)). The site is on fragiola.com (`/charts`,
    fragiola/www#142), refreshed by the `Trigger www build` job.
15. **Every rule a reviewer would otherwise remember is a test** (guard, layout, contract,
    import graph, dependencies, playground manifest, CI image).

## Provenance

**The origin is our own code.** `@fragiola/charts` is the maintainer's proof of concept
[`maurodesouza/poc-headless-chart`](https://github.com/maurodesouza/poc-headless-chart) (MIT,
same author), commit `f7c2170`, moved in as it was and then hardened
(`../guidelines/decisions.md#own-prior-code`). The POC itself was written from scratch under the
no-copy rule below (its `AGENTS.md`, rule 6).

- **Moved:** the cartesian core and the render pipeline, the canvas, WebGL and worker painters,
  the React adapter, their tests, the datasets, the playground and its e2e suites, the baseline
  app and the perf harness, the scripts, and the docs (`docs/decisions.md`, `docs/plan.md`,
  `docs/reports/`).
- **Not moved in v1:** the other families (`polar`, `stats`, `layout`, `geo`, `camera`,
  `webgl/scene`, with their parts, scenarios, baseline pages and tests). Each comes from the POC
  at that commit with its own later Epic.
- **Never package code:** the playground's kit (undo, URL state, announcements) and the perf
  probes.

Code reused from another Fragiola project carries the header
`// From <Project> (fragiola/<repo>, <path>), same author and licence.` (the time-zone math and
`typedChart` are Calendar's; the layout check, `merge-props`, `use-render` and `check-package` are
Dockable's; the examples and site infrastructure is Pivot Table's, Query Builder's and Calendar's).

**The references are read-only behaviour references** under `../references/`. Their features,
behaviour, edge cases and tests are studied. **Nothing is copied from them**: no code, no files,
no types, no tests, no CSS, no docs text, no API taken as is, not even adapted or translated
snippets, whatever their licence. The model, API, primitives and every algorithm are Fragiola's
own; upstream tests and issues describe behaviour we reproduce with our own tests. The baseline
libraries are installed only in `apps/perf` and never imported by `packages/*`
(`tests/dependencies.test.ts`).

| reference | version, licence | studied for | left behind |
| --- | --- | --- | --- |
| ECharts | 6.1, Apache-2.0 | sampling, stack strategies, log axes with values ≤ 0, large and progressive modes, tooltip triggers | its weight, built-in widgets, an `aria` label with no keyboard or table |
| ECharts GL | 2.1, BSD-3-Clause | progressive GPU scatter | re-projection per frame |
| uPlot | newer than 1.6.32, MIT | columnar data, range policy, time increments and DST, per-pixel decimation, a DOM cursor over the canvas | a full rescan per update, no accessibility |
| lightweight-charts | 5.3, Apache-2.0 | the incremental update path, invalidation levels, HiDPI crispness, right-edge rules while streaming | index-only x, no time zones, no accessibility |
| deck.gl | 10 alpha, MIT | typed-array attributes, partial uploads, viewport as uniforms, float precision | GPU picking, its dependency weight |
| d3 modules | ISC (d3-sankey BSD-3-Clause) | tick steps, `nice`, log and time ticks, band formulas, gaps, curves, stack offsets | its own locale tables (we use `Intl`) |
| Observable Plot | 0.6, ISC | defaults: scale inference, the zero rule, tick density, multi-level time labels | UTC-only dates, fixed margins, no keyboard or table |
| visx | 4, MIT | composition of primitives, the keyboard intents of its a11y package | boilerplate per chart, a node per datum |
| Recharts | 3.11, MIT | the few-lines developer experience, reduced-motion defaults | a Redux store, whole-chart renders, one shared keyboard index |
| MUI X Charts | 9 (`x-charts` MIT; pro and premium commercial) | single-component and composed APIs, keyboard keys between series, slider handles for zoom | zoom, sampling and WebGL behind a licence, strings in the library |
| Highcharts | 13, **proprietary** (behaviour only, with extra care) | the accessibility module: tab stops, series and point navigation, the data table, new-data announcements, forced colours | built-in strings, no reduced motion |
| data-navigator | 3.3, MIT | structured navigation: levels, named commands any input can run, drill in and out | the app writing the key loop and geometry |
| WAI-ARIA Authoring Practices | W3C | grid and treegrid keys, table, slider, tooltip and keyboard conventions | - |

[`docs/reports/survey.md`](docs/reports/survey.md) holds the planning survey: the feature map,
the edge cases to test, and what each reference does that we do better.

## Source layout

From the guidelines (`../guidelines/repository.md#source-layout`). `pnpm check` runs
`check:layout`, which fails on a tracked name that is not kebab-case and on a non-entry file at
the root of a package's `src/`.

- **Every file and folder name is kebab-case**, the kebab-case of its main export
  (`createLinearScale` → `create-linear-scale.ts`, `ChartLine` → `chart-line.tsx`). Tool suffixes
  stay (`.test.ts`, `.perf.ts`, `.config.ts`).
- **A package's `src/` is never flat.** Its root holds only its entries (`index.ts`, `parts.ts`,
  `canvas.ts`, `webgl.ts`, `worker.ts`, `format.ts`, `export.ts`).

  | workspace | folders |
  | --- | --- |
  | `core` | one per domain: `scale/`, `tick/`, `time-zone/`, `downsample/`, `curve/`, `stack/`, `table/`, `transform/`, `geometry/`, `hit/`, `data/`, `defaults/`, `format/`, `model/`, `commands/`, `schema/`, `engine/`, `keyboard/`, `navigation/`, `density/`, `coord/`, `marks/`, `canvas/`, `webgl/`, `worker/`, `export/` |
  | `react` | `components/`, `hooks/`, `utils/`, `canvas/`, `webgl/`, `worker/`, `format/`, `export/`; the namespace in `parts.ts` |
  | `vue` | `components/`, `composables/`, `utils/`, `canvas/`, `webgl/`, `worker/`, `format/`, `export/`; the namespace in `parts.ts` |
  | `angular` | `components/` (parts with default content), `directives/`, `inject/`, `utils/`, `canvas/`, `webgl/`, `worker/`, `format/`, `export/`; `CHART` in `parts.ts` |
  | `svelte` | `components/`, `runes/`, `utils/`, `canvas/`, `webgl/`, `worker/`, `format/`, `export/`; the namespace in `parts.ts` |

- **One public function, component or hook per file**, with its types beside it. Functions used
  only together may share a file.
- **In the core, `tests/` mirrors `src/`**; `tests/guard.test.ts` covers the whole package.
- **No barrel files inside the folders.** Entries import each module directly.
- Internal helpers follow `utils-implementation`: one namespace object per domain.

## Toolchain

pnpm (`packageManager` pinned), Node >= 24, TypeScript 7 (strict, `noUncheckedIndexedAccess`,
`verbatimModuleSyntax`), tsdown for the packages, Vite 8 for the apps, Vitest 5 (core in node,
react, vue, angular and svelte in jsdom), Playwright (Chromium) with `@axe-core/playwright`, Biome,
React 19, Vue 3.5 (single-file components in the examples and the docs, render functions in the
package), Angular 22 (zoneless, standalone, built by ng-packagr; Vite with Analog in the examples),
Svelte 5 (runes, built by `@sveltejs/package`, checked by `svelte-check`), Tailwind 4 (apps and
examples only). `packages/vue` and `examples/vue` pin TypeScript 6.0.3: `vue-tsc` (their typecheck,
and the docs' Vue code) does not run on TypeScript 7 yet; so do `packages/angular` and
`examples/angular`, for the Angular compiler (`ngc`, which also compiles the docs' Angular code
with strict templates), and `packages/svelte` and `examples/svelte`, for `svelte-check` (which also
checks the docs' Svelte code). **Pin dependencies to exact versions published at least 7 days
before install** (`npm view <pkg> time`). In the repository the packages resolve to their sources
through the `@fragiola/source` export condition; the published `exports` are
`publishConfig.exports`, dist only.

`/tmp` on the maintainer's machine is a small tmpfs: large installs, clones, scratch apps and
caches go under `~/.cache`. The machine is shared: stop only your own processes, by PID.

## Scripts

| script | does |
| --- | --- |
| `pnpm check` / `check:fix` | Biome lint and format, then `check:layout`, `check:schemas` and `check:commands` (the published schema files and the generated commands page are current; `pnpm generate:schemas` / `generate:commands` rewrite them) |
| `pnpm typecheck` | every workspace's TypeScript |
| `pnpm test` | Vitest: the repository's own tests and every workspace's |
| `pnpm build` | the packages (tsdown) and the apps, then `scripts/check-dts.ts` |
| `pnpm check:package` | pack, check `exports`, `publint`, `attw --profile esm-only`, smoke-install the tarballs in a scratch app; `node scripts/check-package.ts --tarballs <dir>` checks tarballs already packed (the release workflow's) instead of packing |
| `pnpm e2e` | Playwright against production builds of the playground and of each examples app (React, Vue, Angular, Svelte) |
| `pnpm --filter examples-<framework> visual` | the golden screenshots of that framework, compared (or written, `--update-snapshots`) in CI's Playwright image through Docker, never on the host |
| `pnpm dev` | the playground |
| `pnpm site:export --base <path> --out <dir>` / `site:dev` | the pages and every framework's embed for fragiola.com (dev port 5201) |
| `pnpm changeset` / `release:version` | Changesets; the packages are one `fixed` group. Only the release workflow runs `release:version` ([Releasing](#releasing)) |
| `pnpm size`, `pnpm bench` | reports, never gates (they rewrite JSON under `docs/reports/data`: commit it only with a report) |
| `pnpm perf`, `pnpm perf:profile` | the performance harness and V8 profiles → `docs/reports/data/`; local only, reports. `pnpm perf <scenario>` narrows a run (no `--`: it would run everything); a narrowed run writes `<scenario>.partial.json`, untracked |
| `pnpm perf:matrix` | the comparison table from the reports' JSON |
| `pnpm --filter perf pages` | the comparison pages render (local only) |
| `pnpm perf:gpu` | the harness in headed Chrome on the machine's GPU, for hours. **An agent never runs it**: the maintainer starts it ([`docs/perf-gpu.md`](docs/perf-gpu.md)) |

## CI

`.github/workflows/ci.yml` (`../guidelines/repository.md#ci`) runs on pull requests and on a
manual run: Checks (`check`, `typecheck`, `test`, `build`),
Package, Changesets, Changes (only the E2E suites a change can affect), E2E in
`mcr.microsoft.com/playwright:v<version>-noble` (the exact pinned `@playwright/test`; no
`playwright install`), Site export. A push to `main` runs only **Trigger www build**: a
`repository_dispatch` `project-updated` (slug `charts`) to fragiola/www, which rebuilds
fragiola.com; it needs the `WWW_DISPATCH_TOKEN` secret and is skipped without it. Every other job
skips a push (main is what its pull request tested). The `size`, `bench` and perf scripts never
run in CI (a guard test).

`.github/workflows/release.yml` runs on every push to `main` ([Releasing](#releasing)); a guard
test (`site/tests/ci-workflow.test.ts`) holds its repository check, its `npm` environment, its
build of the packages and its `check-package --tarballs` step.

## Releasing

**Releasing is a merge.** Changesets versions the five packages together (one `fixed` group) and
`.github/workflows/release.yml` publishes them over npm trusted publishing (OIDC, provenance, no
token) when the Version Packages PR is merged: its pack job builds every package (tsdown,
ng-packagr for Angular, `@sveltejs/package` for Svelte), packs them with pnpm, checks those very
tarballs (`scripts/check-package.ts --tarballs`), and only then the publish job, in the `npm`
environment (main only), publishes them. A PR that changes what a package ships
(`changedFilePatterns` in `.changeset/config.json`) adds a changeset (`pnpm changeset`); while
`0.x`, a break is a `minor`, anything else a `patch`. Never run `npm`, `pnpm` or `changeset`
publish by hand: the stubs and `npm trust` of the first release are the maintainer's steps
([`docs/releasing.md`](docs/releasing.md), which also covers adding a package and a failed
publish).

## What needs a person

- The screen reader pass (NVDA, VoiceOver, TalkBack): [`docs/screen-reader-pass.md`](docs/screen-reader-pass.md).
- Touch on real devices: [`docs/touch-devices-pass.md`](docs/touch-devices-pass.md).
- The real-GPU performance run: [`docs/perf-gpu.md`](docs/perf-gpu.md).

[`docs/reports/final-v1.md`](docs/reports/final-v1.md) maps every guarantee of v1 to its test.

Known gaps are tracked locally in `~/organizations/fragiola/todo/charts.md`, never on a public
page.

## Conventions

- Biome: 4-space indent, double quotes, LF, organized imports.
- Commits: gitmoji-conventional (`✨ feat(core): ...`, `🐛 fix(react): ...`, `✅ test(e2e): ...`,
  `🔧 chore: ...`, `📝 docs: ...`), a short bullet body.
- Branches `<type>/epic-<n>-<short-description>`; worktrees under `.worktrees/`.
- Code, docs, issues, pull requests and commit messages in English.
- Every PR that changes what a package ships carries a changeset.
- A scenario added to the playground is added to its manifest in the same change.
- The adapters stay at parity: a part, prop or example added to one is added to every adapter in
  the same change (`examples/vue/tests/examples.test.ts`, `examples/angular/tests/examples.test.ts`
  and `examples/svelte/tests/examples.test.ts` require React's examples, the docs' snippet test a
  Vue, an Angular and a Svelte block wherever a page shows React's).
