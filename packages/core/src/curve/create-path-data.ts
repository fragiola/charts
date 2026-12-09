import type { PathSink } from "./path-sink.ts";

// Coordinates are rounded to 0.1 px: below what a screen shows, and it keeps the string short (a
// zoom frame rebuilds it).
const round = (value: number) => Math.round(value * 10) / 10;

/** A path sink that writes SVG path data. */
export interface PathData extends PathSink {
    /** the `d` so far */
    toString(): string;
}

/** A sink that builds the `d` of an SVG path. */
export function createPathData(): PathData {
    const parts: string[] = [];
    return {
        moveTo: (x, y) => {
            parts.push(`M${round(x)},${round(y)}`);
        },
        lineTo: (x, y) => {
            parts.push(`L${round(x)},${round(y)}`);
        },
        bezierCurveTo: (c1x, c1y, c2x, c2y, x, y) => {
            parts.push(
                `C${round(c1x)},${round(c1y)},${round(c2x)},${round(c2y)},${round(x)},${round(y)}`,
            );
        },
        closePath: () => {
            parts.push("Z");
        },
        toString: () => parts.join(""),
    };
}
