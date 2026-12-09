---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The model API, typed and described.

Typed ids. `createChartModel<Types>()`, `createChartData<Types>()`, `createChartEngine<Types>()`, `Chart.Root<Types>` and the hooks (`useChart<Types>()`, `useChartHover`, `useChartView`, `useChartAxis`, `useChartSeries`, `useChartLegendItem`) take a `ChartTypes` registry (`{ seriesId; axisId }`): every command payload and result, every `get` / `is` key, the document, the commit events and the parts' `seriesId` / `axisId` props are then checked against the app's own ids. Types only: nothing changes at run time, and without the argument ids are `string` as before.

New commands. `chart.set` (the time zone), `axis.add`, `axis.set`, `axis.remove`, `series.add`, `series.set`, `series.move`, `series.remove` edit the descriptors (a patch keeps what it omits and removes an option given as `null`; the result is refused with the document's own issues when it would not load), `viewport.fit` zooms several axes at once to given ranges or to the brush, and `batch` already ran several commands as one commit. `restoreCommands(state, target)` lists the commands that take a model to a saved viewport, brush, selection and hidden series (undo, a URL).

Schemas. Every command has a payload schema and a result schema, tested equal to its TypeScript type; `model.get("commands")` lists each with a description written for an assistant. `dispatch` validates the envelope and the payload of every command and answers with a result, never a throw (`unknown_command`, `invalid_payload` with `path` and `issues`). The document schema and the command list are also published as JSON: `@fragiola/charts/schema/chart.json` and `@fragiola/charts/schema/commands.json`. The engine gains `can` and `check`, and validates its actions' payloads the same way.

Breaking:

- **The brush spans any number of axes.** `Brush` is `{ ranges: [{ axisId, range }, ...] }` (one range per axis: a band on one axis, a rectangle on an x and a y axis), in the document, in `brush.set` and in `get("brush")`; it was `{ axisId, range }`. `Chart.Brush` draws either.
- `model.is("viewport-following", { axisId })` is `model.is("axis-following", { axisId })`; `model.is("viewport-zoomed", { axisId })` is `model.is("axis-zoomed", { axisId })`, and `viewport-zoomed` takes no payload (any axis). New: `model.is("point-focused", ref)`.
- **The surface only the removed chart families used is gone**: the document fields `exploded`, `drill`, `pinned` and `camera` with their `get` / `is` keys and types (`PinnedNode`, `Camera`, `LayoutSeriesKind`, `LAYOUT_SERIES_KINDS`), the families' command types, `createChartModel`'s `commands` option and `ChartLayout.commands`, their key actions and announcements, and `Chart.Mark`'s `exploded` state. `SeriesKind` is `line`, `area`, `scatter`, `bar` and `layout` (a series a `ChartLayout` places, with no axes).
- A `null` payload is `invalid_payload` (only an absent payload is `{}`); the model and the engine objects are frozen.
- Ids the model generates are the first free `axis-<n>` / `series-<n>`, and never collide with an id the document gives.
