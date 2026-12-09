// A mark's look, the app's answer for each mark to every marks painter (canvas, WebGL), and a
// colour as the painters hand it to a raster or a shader. Renderer-neutral: the painters share it.

/** A mark's look; absent fill or stroke: not filled or not stroked. */
export interface MarkStyle {
    readonly fill?: string;
    readonly stroke?: string;
    readonly lineWidth?: number;
    /**
     * the stroke's dash, lengths in CSS pixels alternating on and off (an odd list repeated, as
     * a canvas repeats it), starting again at each of the mark's paths; absent or empty: solid.
     * With the stroke's width, the cue that tells marks apart where colours cannot
     */
    readonly dash?: readonly number[];
    readonly opacity?: number;
}

/** A colour as `[red, green, blue, alpha]`: red, green and blue 0–255, alpha 0–1. */
export type Rgba = readonly [number, number, number, number];
