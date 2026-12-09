/**
 * An id no axis or series has yet: the app's `createId` (asked again while it answers a taken
 * one), else the first free `axis-<n>` / `series-<n>`. `undefined` when `createId` keeps
 * answering taken ids.
 */
export function freeId(
    kind: "axis" | "series",
    taken: { has(id: string): boolean },
    createId?: (kind: "axis" | "series") => string,
): string | undefined {
    for (let attempt = 1; attempt <= (createId ? 64 : Infinity); attempt++) {
        const id = createId ? createId(kind) : `${kind}-${attempt}`;
        if (typeof id === "string" && id !== "" && !taken.has(id)) return id;
    }
    return undefined;
}
