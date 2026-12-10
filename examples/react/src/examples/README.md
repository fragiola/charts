# Examples

Each folder is one example of the site's gallery (`fragiola.com/charts/examples/<folder>`),
rendered alone by this app at `index.html?id=<folder>`. `examples/vue` has the same examples as
single-file components (`<slug>/index.vue`), `examples/angular` as standalone components
(`<slug>/index.ts`, its default export) and `examples/svelte` as Svelte components
(`<slug>/index.svelte`), each with this app's `styles.ts`, sibling `.ts` modules and `_kit/`
copied unchanged but for the package name (`examples/<framework>/tests/examples.test.ts`; a module
built on `typedChart` has an Angular counterpart instead, since Angular infers the ids from the
document).

```
src/examples/
  <slug>/index.tsx     the example (default export, "use client")
  <slug>/styles.ts     how it looks: one class string per part
  <slug>/*.ts(x)       optional sibling files, shown in the code panel
  _kit/                shared demo content and app policy: the data sets (`data.ts`), the number
                       and date formats (`format.ts`), the announcements and the keys in words
                       (`announce.ts`), an undo history (`undo.ts`), the view as a query string
                       (`url-state.ts`) and saving an export as a file (`download.ts`); no chart
                       assembly, no styles
```

What every framework's examples share, and no reader copies, lives once in `examples/shared`
(`examples-shared`, private), so another adapter's app of the same examples reuses it:

```
examples/shared/
  src/meta/<slug>.ts   each example's metadata: title, description, category, order, features,
                       docs link, layout, height (one file per example, for every framework)
  src/meta-types.ts    its shape, the categories and the default heights
  src/themes/          the five themes (one CSS file each, values only) and their list
  src/embed/messages.ts  the embed's messages to the site (`fragiola:example:*`)
  scripts/             the examples finder, the manifest builder, the loader generator
  e2e/                 every Playwright spec (smoke with axe, themes, iframe, forced colours,
                       examples/<slug>.spec.ts, the visual layer and its golden screenshots),
                       run against each framework's embed (`examplesE2eConfig`)
  tests/               the metadata, themes, contrast, visual-list and e2e-helper checks
```

An example of this app is a folder `src/examples/<slug>/` with an `index.tsx`, and its metadata is
found by its slug. A folder without metadata, or metadata that no framework app has a folder for,
fails `examples/shared/tests/meta.test.ts`.

## Categories

The gallery groups examples by what they show (`CATEGORIES` in `examples/shared/src/meta-types.ts`,
in sidebar order; the site export contract calls a category a `level`).

| category | what belongs in it |
|---|---|
| `basics` | a chart in a few lines: rows and a `series` list on the root, every part drawing its default structure (lines, bars, areas, scatters, two value axes, an empty state) |
| `styling` | recipes for the look: the same charts with their parts replaced (your own ticks, tooltip, legend), through children functions, `render`, `className` from the state and the hooks |
| `interaction` | what a pointer does and what the app does with it: zoom, pan, the brush and its handles, selection, charts synced by value |
| `data` | volume and time: a stream appended to the store, a million points in SVG, and the same scatter on a canvas, in a worker and with WebGL |
| `accessibility` | what a person reaches without a pointer or without sight: the keys and the keymap, the announcements, the data table |
| `model-api` | the model as an API: undo and redo, the view in the URL, an assistant driving the chart by JSON, typed ids |

## Adding an example

1. Create `src/examples/<slug>/index.tsx` and `styles.ts`, and its metadata in
   `examples/shared/src/meta/<slug>.ts` (see `meta-types.ts`); then the same example in
   `examples/vue/src/examples/<slug>/` (`index.vue`, the same `styles.ts`), in
   `examples/angular/src/examples/<slug>/` (`index.ts`, the same `styles.ts`) and in
   `examples/svelte/src/examples/<slug>/` (`index.svelte`, the same `styles.ts`).
2. `pnpm --filter examples-react dev` serves the embed with hot reload
   (`http://localhost:5313/?id=<slug>&theme=<theme>`; it regenerates the loaders). `pnpm site:dev`
   serves it the way fragiola.com asks for it (`http://localhost:5201/charts/embed/react/`).
3. The smoke e2e visits it in every theme (with axe) and inside an iframe. Add a spec for its main
   behaviour in `examples/shared/e2e/examples/<slug>.spec.ts`: it reaches the example only through
   `data-charts-part`, the state attributes (`data-series-id`, `data-selected`, …), roles,
   accessible names, text and test ids, so every framework's embed runs it unchanged.
   A `basics` or `styling` example also joins the visual layer (see "Golden screenshots").
4. A framework of `COMPLETE_FRAMEWORKS` (`examples/shared/e2e/available.ts`: React, Vue, Angular
   and Svelte) that lacks it fails its spec.

## Anatomy of an example

A reader opens `index.tsx` and sees the logic first: what is rendered, how the chart is assembled,
which API is called. How it looks is one click away, in `styles.ts`. The code panel shows the
example's files, the shared demo content it imports and nothing else.

- **The example assembles the chart itself** (`<Chart.Root>`, the plot, its series, axes and
  overlays in `index.tsx`): `_kit/` never renders a part or calls `useChart`
  (`tests/examples.test.ts`). Each example is whole on its own: a reader copies one folder (and the
  `_kit/` files it imports), never another example's.
- **Copyable imports only**: `react`, `@fragiola/charts-react` and its subpaths (`/canvas`,
  `/webgl`, `/worker`, `/format`),
  Fragiola UI through `#/components/ui/*` and `#/components/atoms/*`, `#/lib/cn`, and relative
  files.
- **A few-lines example styles the default structure from outside**: a part with no children
  renders bare elements, so its class in `styles.ts` reaches them by their `data-charts-part`
  (`[&_[data-charts-part=line]]:…`), and a series takes the theme's colour by its place
  (`data-series-index`). Its tick labels and tooltip values come from `chartFormat`
  (`@fragiola/charts-react/format`), given to the root.
- **Classes live in `styles.ts`**: no class string and no `cn()` in a `.tsx`. A part whose look
  follows its state reads its `data-*` (`data-selected:`, `data-focus-visible:`).
- **Theme-agnostic**: colours are Fragiola UI's palette roles (`bg-palette-base`,
  `text-palette-accent/85`), the theme's series colours (`--charts-series-1-color` …) and its
  per-palette colours (`--charts-grid`, `--charts-axis`, `--charts-label`, `--charts-crosshair`);
  sizes and shapes are the theme's `--charts-*` tokens (`--charts-line-width`,
  `--charts-point-size`, `--charts-bar-radius`, `--charts-grid-dash`, …). Never a fixed colour. The
  canvas layer reads the same tokens from its computed style.
- **The children functions are stable**: tick and item renderers are declared outside the
  component.
- **App policy is `_kit/` code, not a package feature**: what counts as an undo step
  (`_kit/undo.ts`), what a link carries (`_kit/url-state.ts`) and how an export is saved
  (`_kit/download.ts`) are files a reader copies and changes. They use the model's public API only, as the reader's copy will.
- **A worker is a sibling file**: an example that paints in a worker starts it with
  `new Worker(new URL("./paint-worker.ts", import.meta.url), { type: "module" })`; the examples
  finder follows that URL, so the code panel shows the worker's file too.
- **Text and formats are the app's**: the library ships no text. Numbers and dates come from
  `_kit/format.ts` (`Intl`), announcements and key names from `_kit/announce.ts`.
- **Names are the app's**: the chart's `aria-label`, the legend's, the data table's, every
  control's.

## Golden screenshots

`examples/shared/e2e/visual.spec.ts` compares every `basics` and `styling` example, in each of the
five themes, with the images of `examples/shared/e2e/screenshots/<framework>/` (and the two
tooltip recipes once more with their tooltip open). The list is `VISUAL_EXAMPLES`
(`e2e/visual-examples.ts`); `examples/shared/tests/visual.test.ts` fails when an example of those
categories is missing from it, or an image is missing or left over.

The images are made and compared **in CI's Playwright image only**: the visual tests are skipped
unless `CI` or `VISUAL=1` is set, because another machine's fonts and rasteriser draw other
pixels. Never write them on the host. To create or update them, run the suite's browser in the
image the `E2E` jobs use (its tag is the pinned `@playwright/test` version), with Docker:

```sh
pnpm --filter examples-react visual                      # compares
pnpm --filter examples-react visual --update-snapshots   # writes the images
pnpm --filter examples-vue visual --update-snapshots     # the same for Vue's
pnpm --filter examples-angular visual --update-snapshots # Angular's
pnpm --filter examples-svelte visual --update-snapshots  # and Svelte's
```

The image has no pnpm, so the script (`examples/shared/scripts/visual.ts`) builds the packages and
the embed on the host, serves it there (`examples/shared/e2e/serve.ts`, on `EXAMPLES_E2E_PORT` or
5312 for React, 5314 for Vue, 5316 for Angular, 5318 for Svelte), runs `playwright test visual` in the image with `VISUAL=1` and `E2E_REUSE_SERVER=1` (the
container's Playwright reuses the host's server; every other run starts its own and never reuses a
server it finds on its port, which may be another worktree's), and stops the server when the run
ends.

In CI nothing is needed: the `E2E (examples react)`, `E2E (examples vue)`,
`E2E (examples angular)` and `E2E (examples svelte)` jobs run in that image with `CI` set, so the visual tests run with the
rest.

Review the changed images before committing them: a picture that changed without a reason is the
regression this layer is for. In CI a failed comparison is in the job's
`playwright-report-examples-react` artifact, with the expected image, the actual one and their difference.
