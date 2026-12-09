---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Brush, tooltip, keymap and data table edges (Issue #35).

- Keymap: a remap's entry for Tab, or for Enter, Space or Escape with Shift or Ctrl, is never followed and is left out of `engine.get("keymap")`; `keyBinding` refuses Enter, Space and Escape with a modifier. Horizontal bars (every shown series a horizontal bar) walk their categories with Down and Up, in the band axis' screen direction (Up on a reversed band axis), and move across the series with the inline arrows: `keymapFor(direction, walk?)` with the new `KeyWalk` type.
- Table: `orderRows` by x descending keeps the rows with no x last; the new `appendJoin(join, columns, from)` extends a join with appended points in spare room (or answers `undefined` when they do not simply follow), and `Chart.DataTable` uses it while a stream only appends.
- `Chart.DataTable`: no blank strip under a caption or a header that scrolls away with the rows (the window is measured from where the rows start), with `overscan={0}` too; a `sort` by a series that is not a column is ignored (by x, in its direction, and the x header and the state say so); the default x header is the axis id only when the document gave it (a made-up id leaves a nameless `td`, with no sort button).
- `Chart.Tooltip` is measured and placed again when only its content changes size (it observes its element through its window's `ResizeObserver`).
- Brush handles: the keys move over the axis' whole extent (Home and End are its ends, outside a zoomed view too), as `aria-valuemin` / `aria-valuemax` say; a handle keeps a keyboard step from the other one (no zero-width range from Home on the end handle); on a band axis handles snap to the bands' edges, a band apart at least; an end outside a zoomed view is drawn at the plot's edge with `data-outside` (`ChartBrushHandleState.outside`), so its tab stop is never off the plot.
- `Chart.Brush`: the body drags the range (`pointer-events="all"`; a press inside the region moves it instead of starting a new brush), keeping its width inside the axis' whole extent; with the new `focusable` prop it is a slider tab stop (`valueText` for its `aria-valuetext`) whose keys move it. The engine's `adapter.attachBrushBody(element)` wires it. The drawn rectangle stays inside the plot.
