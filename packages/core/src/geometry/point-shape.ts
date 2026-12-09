// A point's shape: the cue beside its colour that tells one series' points from another's (a
// contrast theme has four or five colours). One geometry for every painter: the SVG part's path,
// the canvas path, the raster stamp's coverage and the WebGL sprite's test are these shapes, each
// inside the square of the point's size around its centre.
import { createPathData } from "../curve/create-path-data.ts";
import type { PathSink } from "../curve/path-sink.ts";

/** The shapes a point is drawn as; `"square"` is a painter's default. */
export const POINT_SHAPES = [
    "square",
    "circle",
    "diamond",
    "triangle",
    "cross",
] as const;

export type PointShape = (typeof POINT_SHAPES)[number];

/** A token's or a prop's value as a shape; undefined when it names none. */
export function pointShapeOf(value: string): PointShape | undefined {
    return (POINT_SHAPES as readonly string[]).includes(value)
        ? (value as PointShape)
        : undefined;
}

/** The share of a cross' side its arms are wide. */
const ARM = 1 / 3;

/**
 * Whether a shape of half-size `half` centred on the origin covers the place (`dx`, `dy`), y
 * growing down: what the raster stamps sample and the WebGL sprite tests.
 */
export function pointShapeCovers(
    shape: PointShape,
    dx: number,
    dy: number,
    half: number,
): boolean {
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (ax > half || ay > half) return false;
    switch (shape) {
        case "circle":
            return dx * dx + dy * dy <= half * half;
        case "diamond":
            return ax + ay <= half;
        case "triangle":
            // the apex up: as wide as the square at its base
            return ax <= (dy + half) / 2;
        case "cross":
            return ax <= half * ARM || ay <= half * ARM;
        default:
            return true;
    }
}

/**
 * Traces a shape `size` wide around (`x`, `y`) as one closed path. A circle is not a polygon:
 * the caller draws it with its own arc (`circle`, `context.arc`), and nothing is traced here.
 */
export function tracePointShape(
    sink: PathSink,
    shape: PointShape,
    x: number,
    y: number,
    size: number,
): void {
    const half = size / 2;
    switch (shape) {
        case "circle":
            return;
        case "diamond":
            sink.moveTo(x, y - half);
            sink.lineTo(x + half, y);
            sink.lineTo(x, y + half);
            sink.lineTo(x - half, y);
            break;
        case "triangle":
            sink.moveTo(x, y - half);
            sink.lineTo(x + half, y + half);
            sink.lineTo(x - half, y + half);
            break;
        case "cross": {
            const arm = half * ARM;
            sink.moveTo(x - arm, y - half);
            sink.lineTo(x + arm, y - half);
            sink.lineTo(x + arm, y - arm);
            sink.lineTo(x + half, y - arm);
            sink.lineTo(x + half, y + arm);
            sink.lineTo(x + arm, y + arm);
            sink.lineTo(x + arm, y + half);
            sink.lineTo(x - arm, y + half);
            sink.lineTo(x - arm, y + arm);
            sink.lineTo(x - half, y + arm);
            sink.lineTo(x - half, y - arm);
            sink.lineTo(x - arm, y - arm);
            break;
        }
        default:
            sink.moveTo(x - half, y - half);
            sink.lineTo(x + half, y - half);
            sink.lineTo(x + half, y + half);
            sink.lineTo(x - half, y + half);
    }
    sink.closePath();
}

/** A shape's SVG path data (`d`); empty for a circle, which is a `circle` element. */
export function pointShapePath(
    shape: PointShape,
    x: number,
    y: number,
    size: number,
): string {
    const path = createPathData();
    tracePointShape(path, shape, x, y, size);
    return path.toString();
}
