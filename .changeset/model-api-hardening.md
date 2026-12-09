---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The model API holds every promise it makes (Issue #33).

- A payload a middleware changed in place is validated again, as a replaced one already was: the bus validates the payload again whenever a middleware ran.
- A middleware that throws, or answers without running the command, inside a batch step gives `middleware_error` with the step's path (`/commands/<i>`, `/payload/commands/<i>` by `dispatch`).
- `can` and `check` never call the app's `createId`: a read has no side effects, and its answer carries the default `axis-<n>` / `series-<n>` id.
- New commands `selection.remove` (points not selected are left out; an unknown series is `not_found`) and `selection.toggle` (the selected points leave, the others join at the end; hidden series are refused), with their JSON Schemas in `schema/commands.json`, the catalogue and the commands page.
- `point.focus` refuses an index past the series' data (`refused`, path `/index`) when the model has a data store.
- `axis.set` with a smaller `extent`, fewer `categories` or a wider `minSpan` holds the axis' zoom to its rules at once: moved inside the extent, widened to the minimum span around its middle, kept at the end while the axis follows, reset when it covers the whole extent.
- `ChartInteraction` has `follow` (the zoomed axes that follow their extent's end), and `restoreCommands` restores it with `viewport.follow` after the zooms.
- `hover-at-value` keeps its values: after a zoom, a resize or new data, the hover is placed from them again (it rested on a pixel), until `hover-at`, `clear-hover` or the pointer moves it.
- `barMode: "stacked"` (the unnamed stack) with a log value axis is a validation issue (`/axes/<i>/barMode`, "must not stack bars on a log axis"), refused like a named `stack` already was.
- `data.revision(seriesId)`, `StoredSeries.revision` and the `revision` of `set` / `append` / `update` are the series' own revision, the count of its changes (they were the store-wide counter at its last change). A series set again after `delete` goes on from its count; `revision()` still counts every change of the store.
- `windowRows` renders the rows the view reaches and its overscan, no extra row (it gave one more whenever the view's edges fell on row boundaries).
