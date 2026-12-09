// From Pivot Table (fragiola/pivot-table, examples/vue/src/components/ui/kbd.ts), same author and licence.
// Vue port of the Fragiola UI kbd (examples/react/src/components/ui/kbd.tsx): the same parts,
// `data-slot`s, classes and palette roles. No primitive, no family: a key cap (`<kbd>`) drawn with
// roles, a `line` stroke around a `soft` adornment, its text in `accent`.
//
//   Kbd       one key (`<kbd>`)
//   KbdGroup  the keys of a combination, side by side (a `<kbd>` holding `<kbd>`s)

import { defineComponent, h } from "vue";
import { cn } from "#/lib/cn";

/** A `<kbd>` with its `data-slot` and classes, the fallthrough class after them. */
function kbdPart(name: string, slot: string, classes: string) {
    return defineComponent({
        name,
        inheritAttrs: false,
        setup(_, { attrs, slots }) {
            return () =>
                h(
                    "kbd",
                    {
                        "data-slot": slot,
                        ...attrs,
                        class: cn(classes, attrs.class as string),
                    },
                    slots.default?.(),
                );
        },
    });
}

const Kbd = kbdPart(
    "AppKbd",
    "kbd",
    cn(
        "inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1",
        "rounded-sm border border-palette-line bg-palette-soft px-1",
        "font-sans text-xs font-medium text-palette-accent select-none",
        "[&_svg:not([class*='size-'])]:size-icon-xs",
    ),
);

const KbdGroup = kbdPart(
    "AppKbdGroup",
    "kbd-group",
    "inline-flex items-center gap-1 font-sans",
);

export { Kbd, KbdGroup };
