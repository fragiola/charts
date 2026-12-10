// From Flow (fragiola/flow, packages/angular/src/lib/utils/helpers.ts, itself Splitter's), same
// author and licence: the structural style written onto the app's element, winning over the
// app's own style.
import { afterEveryRender, effect, untracked } from "@angular/core";

/** Structural inline style, camelCase keys (`pointerEvents`): an undefined value leaves the key alone. */
export type StructuralStyle = Readonly<
    Record<string, string | number | undefined>
>;

const kebab = (key: string) =>
    key.startsWith("--")
        ? key
        : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** A style's keys as CSS properties, with their values as text (`0` is `"0"`). */
function cssEntries(style: StructuralStyle): Map<string, string> {
    const entries = new Map<string, string>();
    for (const [key, value] of Object.entries(style)) {
        if (value !== undefined) entries.set(kebab(key), String(value));
    }
    return entries;
}

/** A length in pixels for an inline style: a number gets `px`, a CSS length stays. */
export function px(value: number | string): string {
    return typeof value === "number" ? `${value}px` : value;
}

/**
 * Applies a part's structural style to its element, and keeps it applied as it changes: the keys
 * it sets win over the app's static `style` and over its style bindings (`[style.position]`),
 * which Angular writes when they change: every render ends by writing the structural keys back
 * where a binding replaced them. A key it stops setting gets the app's value back. Every other key
 * of the app's style is untouched, and so is what the engine writes itself (the root's
 * `touch-action`).
 */
export function bindStructuralStyle(
    element: HTMLElement | SVGElement,
    style: () => StructuralStyle,
): void {
    const owned = new Map<
        string,
        { value: string; written: string; previous: string }
    >();
    /** the element's `style` attribute as it was left last: unchanged, no binding replaced a key */
    let left: string | null | undefined;
    const write = (name: string, entry: { value: string; written: string }) => {
        element.style.setProperty(name, entry.value);
        entry.written = element.style.getPropertyValue(name);
    };
    /** writes the structural keys back where the app's style replaced them */
    const assert = () => {
        const now = element.getAttribute("style");
        if (left !== undefined && now === left) return;
        for (const [name, entry] of owned) {
            const current = element.style.getPropertyValue(name);
            if (current !== entry.written) {
                entry.previous = current;
                write(name, entry);
            }
        }
        left = element.getAttribute("style");
    };
    effect(() => {
        const next = cssEntries(style());
        untracked(() => {
            assert();
            for (const [name, { previous }] of owned) {
                if (!next.has(name)) {
                    if (previous === "") {
                        element.style.removeProperty(name);
                    } else {
                        element.style.setProperty(name, previous);
                    }
                    owned.delete(name);
                }
            }
            for (const [name, value] of next) {
                const entry = owned.get(name);
                if (!entry) {
                    const previous = element.style.getPropertyValue(name);
                    const created = { value, written: "", previous };
                    owned.set(name, created);
                    write(name, created);
                } else if (entry.value !== value) {
                    entry.value = value;
                    write(name, entry);
                }
            }
            left = element.getAttribute("style");
        });
    });
    afterEveryRender({ write: assert });
}
