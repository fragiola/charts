// From Flow (fragiola/flow, packages/svelte/src/utils/plain.svelte.ts), same author and licence.
// What the app gives, as the core takes it: plain data, never a Svelte proxy. A value the app keeps
// in a deep `$state` is a proxy; the model holds frozen plain data, and a frozen value (the
// model's own, written back to a `bind:`) is taken as it is.

/**
 * A value the app owns, without its proxy (a frozen value is taken as it is). Plain objects and
 * arrays are copied here, key by key (a proxy read through gives its values), the frozen parts
 * shared; anything else goes to `$state.snapshot`. Cyclic data is not supported (the model refuses
 * it anyway).
 */
export function plain<V>(value: V): V {
    return copy(value) as V;
}

function copy(value: unknown): unknown {
    if (value === null || typeof value !== "object" || Object.isFrozen(value)) {
        return value;
    }
    if (Array.isArray(value)) return value.map(copy);
    if (Object.getPrototypeOf(value) === Object.prototype) {
        const result: Record<string, unknown> = {};
        for (const key of Object.keys(value)) {
            result[key] = copy((value as Record<string, unknown>)[key]);
        }
        return result;
    }
    return $state.snapshot(value);
}

/**
 * A copy of a frozen value the app may write to: what a `bind:` gets when the app keeps it in a
 * deep `$state` (a proxy of a frozen value breaks on its next write). Arrays and plain objects are
 * copied all the way down.
 */
export function thawed<V>(value: V): V {
    if (value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(thawed) as V;
    if (Object.getPrototypeOf(value) !== Object.prototype) return value;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
        result[key] = thawed((value as Record<string, unknown>)[key]);
    }
    return result as V;
}
