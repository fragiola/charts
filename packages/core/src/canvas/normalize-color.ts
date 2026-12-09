// A CSS colour as the RGBA a pixel buffer takes. A 2D context normalizes the colours it accepts:
// most to `#rrggbb` or `rgba(...)`, which are parsed; one it keeps in its own space (`oklch(...)`,
// `color(display-p3 ...)`, a `color-mix()` it resolved to one of those) is painted on a pixel and
// read back, so a theme written in oklch stays on the painters' raster paths.
import type { CanvasDrawingContext } from "./canvas-host.ts";
import { parseCanvasColor, type Rgba } from "./raster-points.ts";

/** A value no colour normalizes to: the context still holds it when it refused the colour. */
const REFUSED = "#010203";

/**
 * The colour a 2D context draws `value` with, or undefined when the context refuses it (not a
 * colour it knows: a gradient's name, `light-dark()`). The context's fill style and the pixel at
 * its origin are left changed: give it a context kept for this (a 1 × 1 canvas off the page).
 */
export function normalizeColor(
    context: CanvasDrawingContext,
    value: string,
): Rgba | undefined {
    context.fillStyle = REFUSED;
    context.fillStyle = value;
    const normalized = context.fillStyle;
    if (typeof normalized !== "string") return undefined;
    if (normalized === REFUSED && value.trim().toLowerCase() !== REFUSED) {
        return undefined;
    }
    const parsed = parseCanvasColor(normalized);
    if (parsed) return parsed;
    if (!context.getImageData) return undefined;
    context.clearRect(0, 0, 1, 1);
    context.fillRect(0, 0, 1, 1);
    const pixel = context.getImageData(0, 0, 1, 1)?.data;
    if (!pixel || pixel.length < 4) return undefined;
    return [
        pixel[0] as number,
        pixel[1] as number,
        pixel[2] as number,
        (pixel[3] as number) / 255,
    ];
}
