// Svelte port of the Fragiola UI kbd (examples/react/src/components/ui/kbd.tsx, and examples/vue's):
// the same parts, `data-slot`s, classes and palette roles. No primitive, no family: a key cap
// (`<kbd>`) drawn with roles, a `line` stroke around a `soft` adornment, its text in `accent`.
//
//   Kbd       one key (`<kbd>`)
//   KbdGroup  the keys of a combination, side by side (a `<kbd>` holding `<kbd>`s)

export { default as Kbd } from "./kbd.svelte";
export { default as KbdGroup } from "./kbd-group.svelte";
