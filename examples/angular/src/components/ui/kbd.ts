// From Pivot Table (fragiola/pivot-table, examples/angular/src/components/ui/kbd.ts), same author and licence.
// Angular port of the Fragiola UI kbd (examples/react/src/components/ui/kbd.tsx): the same parts,
// `data-slot`s, classes and palette roles. No primitive, no family: a key cap (`<kbd>`) drawn with
// roles, a `line` stroke around a `soft` adornment, its text in `accent`.
//
//   <kbd kitKbd>        one key
//   <kbd kitKbdGroup>   the keys of a combination, side by side (a `<kbd>` holding `<kbd kitKbd>`s)

import { computed, Directive, input } from "@angular/core";
import { cn } from "#/lib/cn";

const kbd = cn(
    "inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1",
    "rounded-sm border border-palette-line bg-palette-soft px-1",
    "font-sans text-xs font-medium text-palette-accent select-none",
    "[&_svg:not([class*='size-'])]:size-icon-xs",
);

const kbdGroup = "inline-flex items-center gap-1 font-sans";

/** One key, on the app's `<kbd>`: its `data-slot` and classes, a given `class` after them. */
@Directive({
    selector: "kbd[kitKbd]",
    host: { "data-slot": "kbd", "[class]": "classes()" },
})
export class Kbd {
    readonly class = input<string>();
    protected readonly classes = computed(() => cn(kbd, this.class()));
}

/** The keys of a combination, on the app's `<kbd>` holding them. */
@Directive({
    selector: "kbd[kitKbdGroup]",
    host: { "data-slot": "kbd-group", "[class]": "classes()" },
})
export class KbdGroup {
    readonly class = input<string>();
    protected readonly classes = computed(() => cn(kbdGroup, this.class()));
}
