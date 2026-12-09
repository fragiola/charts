// `light-dark(<light>, <dark>)` in a token, resolved by the canvas element's colour scheme. A
// computed style hands a custom property's value over as it was written, and no canvas context
// (nor the 1 × 1 one that normalizes colours for WebGL and the worker) knows which scheme its
// element is in, so the painters pick the branch themselves, once per theme change, before the
// colour reaches a context. Nested calls (`light-dark()` inside `color-mix()`, or in a branch)
// are resolved too.

/** The colour scheme an element is drawn in. */
export type ColorScheme = "light" | "dark";

const FUNCTION = /light-dark\(/i;

/** The value with every `light-dark()` replaced by its branch for `scheme`. */
export function resolveLightDark(value: string, scheme: ColorScheme): string {
    let rest = value;
    let out = "";
    for (let match = FUNCTION.exec(rest); match; match = FUNCTION.exec(rest)) {
        const open = match.index + match[0].length;
        // the arguments: up to the matching parenthesis, split at the comma at depth 0
        let depth = 0;
        let comma = -1;
        let close = -1;
        for (let i = open; i < rest.length; i++) {
            const char = rest[i];
            if (char === "(") depth++;
            else if (char === ")") {
                if (depth === 0) {
                    close = i;
                    break;
                }
                depth--;
            } else if (char === "," && depth === 0 && comma < 0) comma = i;
        }
        // not a call it can read: left as it is (a context refuses it, and it is listed)
        if (close < 0 || comma < 0) return out + rest;
        const branch =
            scheme === "dark"
                ? rest.slice(comma + 1, close)
                : rest.slice(open, comma);
        out +=
            rest.slice(0, match.index) +
            resolveLightDark(branch.trim(), scheme);
        rest = rest.slice(close + 1);
    }
    return out + rest;
}

/**
 * The scheme of a `color-scheme` value as the element has it computed: `dark` alone is dark,
 * `light dark` follows the page's preference, anything else (`normal`, `light`) is light.
 */
export function colorSchemeOf(
    value: string,
    prefersDark: () => boolean,
): ColorScheme {
    const words = value.toLowerCase().split(/\s+/);
    const dark = words.includes("dark");
    if (!dark) return "light";
    return !words.includes("light") || prefersDark() ? "dark" : "light";
}
