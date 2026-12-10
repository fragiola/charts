// Svelte port of the Fragiola UI clickable atom (examples/react/src/components/atoms/clickable/index.tsx,
// and examples/vue's): the same variants, classes and palette roles (the foundation's focus ring,
// box and hover). `Clickable.Button` is a native `<button>` (`type="button"` unless given; Fragiola
// Primitives' Button renders one too); `variant`, `size`, `shape` and `disabled` are its props,
// every other attribute and event goes on the button. The examples use no link, so this port has
// none.

import Button from "./clickable-button.svelte";

export { type ClickableVariants, clickable } from "./clickable";

export const Clickable = { Button };
