---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
---

Brush, tooltip, keymap and data table edges (Issue #35).

- Keymap: a remap's entry for Tab, or for Enter, Space or Escape with Shift or Ctrl, is never followed and is left out of `engine.get("keymap")`; `keyBinding` refuses Enter, Space and Escape with a modifier. Horizontal bars (every shown series a horizontal bar) walk their categories with Down and Up, in the band axis' screen direction (Up on a reversed band axis), and move across the series with the inline arrows: `keymapFor(direction, walk?)` with the new `KeyWalk` type.
