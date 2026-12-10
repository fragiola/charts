// Svelte port of the Fragiola UI segmented control (examples/react/src/components/ui/segmented-control.tsx,
// and examples/vue's): the same parts, `data-slot`s, classes and palette roles (the foundation's
// box, current, hover, focus and disabled members). A `radiogroup` of `radio` buttons, one tab stop,
// the arrows moving the focus and the check together (the APG radio group, as Fragiola Primitives'
// SegmentedControl).
//
// What differs from the React one, and why:
//   - `value` / `onValueChange` are `bind:value` or `value` + `onvaluechange`.
//   - Svelte has no Fragiola Primitives: the root keeps the roving focus itself and measures the
//     checked item into the indicator's `--segment-indicator-*` variables the same way (the item's
//     box from the root's padding box, `inline-start` from the right edge in RTL), again on a
//     resize of either and on a change of the checked item.
//   - The checked item carries `data-active` (as React's `render` adds it), so `current:` lights
//     it, and `data-checked` / `data-unchecked`.

import Item from "./segmented-control-item.svelte";
import ItemText from "./segmented-control-item-text.svelte";
import Root from "./segmented-control-root.svelte";

export const SegmentedControl = { Root, Item, ItemText };
