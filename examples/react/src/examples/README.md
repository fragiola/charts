# Examples

Each folder is one example of the site's gallery (`fragiola.com/charts/examples/<folder>`),
rendered alone by this app at `index.html?id=<folder>`.

```
src/examples/
  <slug>/index.tsx     the example (default export, "use client")
  <slug>/styles.ts     how it looks: one class string per part
  <slug>/*.ts(x)       optional sibling files, shown in the code panel
  _kit/                shared demo content: the data sets (`data.ts`), the number and date
                       formats (`format.ts`), the announcements and the keys in words
                       (`announce.ts`); no chart assembly, no styles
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
  e2e/                 every Playwright spec (smoke with axe, themes, iframe,
                       examples/<slug>.spec.ts), run against each framework's embed
                       (`examplesE2eConfig`)
  tests/               the metadata, themes, contrast and e2e-helper checks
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
| `composition` | the same charts with their parts replaced: a document and a data store, the app's own ticks, tooltip, legend and controls |
| `renderers` | the same chart drawn another way: the canvas layer under the SVG parts, for many points |
| `accessibility` | what a person reaches without a pointer or without sight: the keys, the announcements, the data table |

## Adding an example

1. Create `src/examples/<slug>/index.tsx` and `styles.ts`, and its metadata in
   `examples/shared/src/meta/<slug>.ts` (see `meta-types.ts`).
2. `pnpm --filter examples-react dev` serves the embed with hot reload
   (`http://localhost:5313/?id=<slug>&theme=<theme>`; it regenerates the loaders). `pnpm site:dev`
   serves it the way fragiola.com asks for it (`http://localhost:5201/charts/embed/react/`).
3. The smoke e2e visits it in every theme (with axe) and inside an iframe. Add a spec for its main
   behaviour in `examples/shared/e2e/examples/<slug>.spec.ts`: it reaches the example only through
   `data-charts-part`, the state attributes (`data-series-id`, `data-selected`, …), roles,
   accessible names, text and test ids, so every framework's embed runs it unchanged.
4. A framework of `COMPLETE_FRAMEWORKS` (`examples/shared/e2e/available.ts`: React) that lacks it
   fails its spec.

## Anatomy of an example

A reader opens `index.tsx` and sees the logic first: what is rendered, how the chart is assembled,
which API is called. How it looks is one click away, in `styles.ts`. The code panel shows the
example's files, the shared demo content it imports and nothing else.

- **The example assembles the chart itself** (`<Chart.Root>`, the plot, its series, axes and
  overlays in `index.tsx`): `_kit/` never renders a part or calls `useChart`
  (`tests/examples.test.ts`). Each example is whole on its own: a reader copies one folder (and the
  `_kit/` files it imports), never another example's.
- **Copyable imports only**: `react`, `@fragiola/charts-react` and its subpaths (`/canvas`,
  `/format`),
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
- **Text and formats are the app's**: the library ships no text. Numbers and dates come from
  `_kit/format.ts` (`Intl`), announcements and key names from `_kit/announce.ts`.
- **Names are the app's**: the chart's `aria-label`, the legend's, the data table's, every
  control's.
