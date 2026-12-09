---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
---

Brush, tooltip, keymap and data table edges (Issue #35).

- Keymap: a remap's entry for Tab, or for Enter, Space or Escape with Shift or Ctrl, is never followed and is left out of `engine.get("keymap")`; `keyBinding` refuses Enter, Space and Escape with a modifier. Horizontal bars (every shown series a horizontal bar) walk their categories with Down and Up, in the band axis' screen direction (Up on a reversed band axis), and move across the series with the inline arrows: `keymapFor(direction, walk?)` with the new `KeyWalk` type.
- Table: `orderRows` by x descending keeps the rows with no x last; the new `appendJoin(join, columns, from)` extends a join with appended points in spare room (or answers `undefined` when they do not simply follow), and `Chart.DataTable` uses it while a stream only appends.
- `Chart.DataTable`: no blank strip under a caption or a header that scrolls away with the rows (the window is measured from where the rows start), with `overscan={0}` too; a `sort` by a series that is not a column is ignored (by x, in its direction, and the x header and the state say so); the default x header is the axis id only when the document gave it (a made-up id leaves a nameless `td`, with no sort button).
- `Chart.Tooltip` is measured and placed again when only its content changes size (it observes its element through its window's `ResizeObserver`).
