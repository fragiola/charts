// From Flow (fragiola/flow, packages/angular/src/lib/utils/helpers.ts), same author and licence:
// a part's attributes on the app's element, its own and the defaults the app's win over.
import { effect, untracked } from "@angular/core";

/** An element's attributes, by name: `undefined` (or absent) removes one. */
export type AttributeRecord = Readonly<Record<string, string | undefined>>;

/**
 * Keeps a part's attributes on its element (`data-charts-part`, its state as `""` or absent, its
 * ARIA and geometry): sets the ones given, removes the ones no longer given. Never writes
 * `"false"`.
 */
export function bindAttributes(
    element: Element,
    attributes: () => AttributeRecord,
): void {
    let applied = new Set<string>();
    effect(() => {
        const next = attributes();
        untracked(() => {
            const now = new Set<string>();
            for (const [name, value] of Object.entries(next)) {
                if (value === undefined) continue;
                if (element.getAttribute(name) !== value)
                    element.setAttribute(name, value);
                now.add(name);
            }
            for (const name of applied) {
                if (!now.has(name)) element.removeAttribute(name);
            }
            applied = now;
        });
    });
}

/**
 * Applies attributes the app overrides (a line's `fill="none"`, a point's `r`, a plot's `role`
 * and `tabindex`, a button's `type`): an attribute is written only while the element has none of
 * its own (none, or the value written here last), so the app's static attribute or `[attr.*]`
 * binding wins.
 */
export function bindBaseAttributes(
    element: Element,
    attributes: () => AttributeRecord,
): void {
    const written = new Map<string, string>();
    effect(() => {
        const next = attributes();
        untracked(() => {
            for (const [name, value] of Object.entries(next)) {
                const current = element.getAttribute(name);
                if (current !== null && current !== written.get(name)) {
                    written.delete(name);
                    continue;
                }
                if (value === undefined) {
                    if (current !== null) element.removeAttribute(name);
                    written.delete(name);
                    continue;
                }
                if (current !== value) element.setAttribute(name, value);
                written.set(name, value);
            }
        });
    });
}

/** `data-*` attributes from a record: `true` → present (empty), `false`/`undefined` → absent. */
export function dataAttributes(
    record: Readonly<Record<string, string | number | boolean | undefined>>,
): Record<string, string | undefined> {
    const attributes: Record<string, string | undefined> = {};
    for (const [key, value] of Object.entries(record)) {
        attributes[`data-${key}`] =
            value === true
                ? ""
                : value === false || value === undefined
                  ? undefined
                  : String(value);
    }
    return attributes;
}

/** Numbers and strings as attribute values (`undefined` stays absent). */
export function attributeValues(
    record: Readonly<Record<string, string | number | undefined>>,
): Record<string, string | undefined> {
    const attributes: Record<string, string | undefined> = {};
    for (const [key, value] of Object.entries(record)) {
        attributes[key] = value === undefined ? undefined : String(value);
    }
    return attributes;
}
