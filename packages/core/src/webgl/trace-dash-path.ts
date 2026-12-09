// A dashed line's vertices for the WebGL painter: the view's own pixel points traced as the canvas
// traces them (`traceLine`: its curve, its gaps), a cubic flattened into pieces of about two CSS
// pixels, and per vertex how far along its run it is. A dash runs along the path on the screen,
// which a zoom stretches unevenly, so a dashed line is traced each paint, as the canvas strokes it,
// instead of being drawn from the uploaded values through uniforms.
import { type TraceOptions, traceLine } from "../curve/trace-line.ts";

/** the longest piece a cubic is flattened into, CSS pixels */
const PIECE = 2;
/** the most pieces one cubic is flattened into */
const MAX_PIECES = 64;

/**
 * The path through `length` interleaved points as vertices `[x, y, along, 0]` (CSS pixels): a run
 * starts at `along` 0 (a canvas starts its dash list again at each subpath), and a vertex of
 * `NaN`s sits between two runs (no segment joins them).
 */
export function traceDashPath(
    points: ArrayLike<number>,
    length: number,
    options: TraceOptions = {},
): Float32Array {
    const out: number[] = [];
    let x = Number.NaN;
    let y = Number.NaN;
    let along = 0;
    let startX = 0;
    let startY = 0;
    const lineTo = (nx: number, ny: number) => {
        along += Math.hypot(nx - x, ny - y);
        x = nx;
        y = ny;
        out.push(x, y, along, 0);
    };
    traceLine(
        {
            moveTo(nx, ny) {
                if (out.length > 0) {
                    out.push(Number.NaN, Number.NaN, Number.NaN, 0);
                }
                x = startX = nx;
                y = startY = ny;
                along = 0;
                out.push(x, y, 0, 0);
            },
            lineTo,
            bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey) {
                const reach =
                    Math.hypot(c1x - x, c1y - y) +
                    Math.hypot(c2x - c1x, c2y - c1y) +
                    Math.hypot(ex - c2x, ey - c2y);
                const pieces = Math.min(
                    MAX_PIECES,
                    Math.max(1, Math.ceil(reach / PIECE)),
                );
                const x0 = x;
                const y0 = y;
                for (let i = 1; i <= pieces; i++) {
                    const t = i / pieces;
                    const u = 1 - t;
                    const a = u * u * u;
                    const b = 3 * u * u * t;
                    const c = 3 * u * t * t;
                    const d = t * t * t;
                    lineTo(
                        a * x0 + b * c1x + c * c2x + d * ex,
                        a * y0 + b * c1y + c * c2y + d * ey,
                    );
                }
            },
            closePath() {
                lineTo(startX, startY);
            },
        },
        points,
        length,
        options,
    );
    return Float32Array.from(out);
}
