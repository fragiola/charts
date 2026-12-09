// A series' buffers as the WebGL programs read them: slots of placed values, made once per buffers
// and axis kinds, never per zoom step. Placed space is the buffers' own space with a log axis'
// values as their logarithms (`logSpacePlacement`), so every transform left is a pair of uniforms.
//
// - a scatter: its points, the store's own columns when no axis is a log one;
// - a line or an area: its vertices. A straight line through its gaps is the store's own columns
//   (`direct`: no copy, and an append can upload its tail alone). `connectGaps` drops the missing
//   vertices; a step curve adds its corners (exact in placed space: a corner is at a vertex's x,
//   or halfway between two); a monotone curve keeps the vertices and adds each one's tangent,
//   Steffen's, by the tracer's own functions (`curve/curve-stream.ts`): the curve is a cubic in y
//   over an x that moves evenly, so the vertex shader evaluates it between two vertices, and a
//   straight map of both axes keeps it the same curve;
// - a bar series: two corners per bar that has a value and an extent.
import {
    type AxisTransform,
    logSpacePlacement,
    type ViewTransform,
} from "../coord/view-transform.ts";
import { endTangent, tangentAt } from "../curve/curve-stream.ts";
import { columnAt, type MarkBuffers } from "../marks/mark-buffers.ts";

type Values = Float64Array | Float32Array;

export interface SeriesGeometry {
    readonly kind: "points" | "path" | "bars";
    /** the slots' placed values (a bar: its two corners, one after the other) */
    readonly x: Values;
    readonly y: Values;
    /** slots */
    readonly length: number;
    /** an area's lower edge per slot (a stacked area's), placed */
    readonly base?: Values;
    /** a monotone curve: the tangent at each slot (dy/dx in placed space), and its base's */
    readonly slope?: Float32Array;
    readonly baseSlope?: Float32Array;
    /** `x` and `y` are the buffers' own columns */
    readonly direct: boolean;
    /** a monotone curve: the widest and the tallest step between two slots, placed */
    readonly maxDx: number;
    readonly maxDy: number;
}

const finite = (value: number) => (Number.isFinite(value) ? value : 0);

/** Steffen's tangents of the runs between gaps, as the tracer's stream computes them. */
function tangents(x: Values, y: Values, length: number): Float32Array {
    const out = new Float32Array(length);
    const valid = (i: number) =>
        !Number.isNaN(x[i] as number) && !Number.isNaN(y[i] as number);
    let i = 0;
    while (i < length) {
        if (!valid(i)) {
            i++;
            continue;
        }
        let end = i;
        while (end + 1 < length && valid(end + 1)) end++;
        const at = (k: number) => [x[k] as number, y[k] as number] as const;
        if (end > i) {
            if (end === i + 1) {
                // two points: straight
                const [ax, ay] = at(i);
                const [bx, by] = at(end);
                const slope = finite((by - ay) / (bx - ax));
                out[i] = slope;
                out[end] = slope;
            } else {
                for (let k = i + 1; k < end; k++) {
                    const [ax, ay] = at(k - 1);
                    const [bx, by] = at(k);
                    const [cx, cy] = at(k + 1);
                    out[k] = finite(tangentAt(ax, ay, bx, by, cx, cy));
                }
                const [ax, ay] = at(i);
                const [bx, by] = at(i + 1);
                out[i] = finite(
                    endTangent(ax, ay, bx, by, out[i + 1] as number),
                );
                const [px, py] = at(end - 1);
                const [qx, qy] = at(end);
                out[end] = finite(
                    endTangent(px, py, qx, qy, out[end - 1] as number),
                );
            }
        }
        i = end + 1;
    }
    return out;
}

const placeOf = (axis: AxisTransform) =>
    axis.straight ? undefined : (value: number) => axis.map(value);

/** The geometry of a series' buffers under a transform's axis kinds, or undefined (nothing to draw). */
export function seriesGeometry(
    buffers: MarkBuffers,
    transform: ViewTransform,
): SeriesGeometry | undefined {
    const placement = logSpacePlacement(transform);
    const placeX = placeOf(placement.x);
    const placeY = placeOf(placement.y);
    const run = buffers.runs[0];
    if (!run) return undefined;
    if (run.kind === "circle") {
        const { cx, cy } = run;
        if (!(cx instanceof Float64Array) || !(cy instanceof Float64Array)) {
            return undefined;
        }
        const direct = !placeX && !placeY;
        return {
            kind: "points",
            x: placeX ? cx.map(placeX) : cx,
            y: placeY ? cy.map(placeY) : cy,
            length: run.length,
            direct,
            maxDx: 0,
            maxDy: 0,
        };
    }
    if (run.kind === "rect") {
        const xs: number[] = [];
        const ys: number[] = [];
        for (const entry of buffers.runs) {
            if (entry.kind !== "rect") continue;
            for (let i = 0; i < entry.length; i++) {
                const width = columnAt(entry.width, i);
                const height = columnAt(entry.height, i);
                // a missing value, or no bar at all
                if (!(Math.abs(width) > 0 && Math.abs(height) > 0)) continue;
                const x = columnAt(entry.x, i);
                const y = columnAt(entry.y, i);
                const x0 = placeX ? placeX(x) : x;
                const x1 = placeX ? placeX(x + width) : x + width;
                const y0 = placeY ? placeY(y) : y;
                const y1 = placeY ? placeY(y + height) : y + height;
                if (Number.isNaN(x0 + x1 + y0 + y1)) continue;
                xs.push(x0, x1);
                ys.push(y0, y1);
            }
        }
        return {
            kind: "bars",
            x: Float64Array.from(xs),
            y: Float64Array.from(ys),
            length: xs.length,
            direct: false,
            maxDx: 0,
            maxDy: 0,
        };
    }
    if (run.kind !== "polyline") return undefined;
    const curve = run.curve ?? "linear";
    const connect = run.connectGaps === true;
    const { xs, ys, base } = run;
    const n = xs.length;
    if (!placeX && !placeY && curve === "linear" && !connect) {
        return {
            kind: "path",
            x: xs,
            y: ys,
            length: n,
            ...(base ? { base } : {}),
            direct: true,
            maxDx: 0,
            maxDy: 0,
        };
    }
    // placed, and without the missing vertices a line runs over
    let px = new Float64Array(n);
    let py = new Float64Array(n);
    let pb = base ? new Float64Array(n) : undefined;
    let count = 0;
    for (let i = 0; i < n; i++) {
        const x = placeX ? placeX(xs[i] as number) : (xs[i] as number);
        const y = placeY ? placeY(ys[i] as number) : (ys[i] as number);
        if (connect && (Number.isNaN(x) || Number.isNaN(y))) continue;
        px[count] = x;
        py[count] = y;
        if (pb && base) {
            const value = base[i] as number;
            pb[count] = placeY ? placeY(value) : value;
        }
        count++;
    }
    px = px.subarray(0, count);
    py = py.subarray(0, count);
    pb = pb?.subarray(0, count);
    if (curve === "monotone") {
        let maxDx = 0;
        let maxDy = 0;
        for (let i = 1; i < count; i++) {
            const dx = Math.abs((px[i] as number) - (px[i - 1] as number));
            const dy = Math.abs((py[i] as number) - (py[i - 1] as number));
            const db = pb
                ? Math.abs((pb[i] as number) - (pb[i - 1] as number))
                : 0;
            if (dx > maxDx) maxDx = dx;
            if (dy > maxDy) maxDy = dy;
            if (db > maxDy) maxDy = db;
        }
        return {
            kind: "path",
            x: px,
            y: py,
            length: count,
            ...(pb ? { base: pb, baseSlope: tangents(px, pb, count) } : {}),
            slope: tangents(px, py, count),
            direct: false,
            maxDx,
            maxDy,
        };
    }
    if (curve !== "linear") {
        // a step's corners between two vertices that are both there
        const corners = curve === "step-middle" ? 2 : 1;
        const sx = new Float64Array(count * (corners + 1));
        const sy = new Float64Array(sx.length);
        const sb = pb ? new Float64Array(sx.length) : undefined;
        let at = 0;
        const push = (x: number, y: number, b: number) => {
            sx[at] = x;
            sy[at] = y;
            if (sb) sb[at] = b;
            at++;
        };
        for (let i = 0; i < count; i++) {
            const x = px[i] as number;
            const y = py[i] as number;
            const b = pb ? (pb[i] as number) : 0;
            push(x, y, b);
            if (i + 1 >= count) continue;
            const nx = px[i + 1] as number;
            const ny = py[i + 1] as number;
            const nb = pb ? (pb[i + 1] as number) : 0;
            if (Number.isNaN(x + y + nx + ny)) continue;
            if (curve === "step-after") push(nx, y, b);
            else if (curve === "step-before") push(x, ny, nb);
            else {
                const middle = (x + nx) / 2;
                push(middle, y, b);
                push(middle, ny, nb);
            }
        }
        px = sx.subarray(0, at);
        py = sy.subarray(0, at);
        pb = sb?.subarray(0, at);
        count = at;
    }
    return {
        kind: "path",
        x: px,
        y: py,
        length: count,
        ...(pb ? { base: pb } : {}),
        direct: false,
        maxDx: 0,
        maxDy: 0,
    };
}
