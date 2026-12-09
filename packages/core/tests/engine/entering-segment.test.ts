// The view keeps the segment that enters the plot from a point outside it (Issue #11): a zoom
// between two points still draws the line through, a line that runs over its gaps comes from
// the last real point outside, and a smooth curve does not change shape as a point leaves the
// plot. SVG (the path) and the canvas painter (the same points) agree; the WebGL painter draws a
// straight line's segments from the whole data and lists the rest as unsupported
// (tests/webgl/unsupported-series.test.ts).
import { describe, expect, it } from "vitest";
import { createCanvasPainter } from "../../src/canvas/create-canvas-painter.ts";
import type { Curve } from "../../src/curve/curve.ts";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { SeriesKind } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { fakeCanvas, fakeCanvasHost } from "../fixtures/fake-canvas.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const GAP = Number.NaN;

/** Ten points at x = 0..9 on a 1000 × 400 plot with no insets, y = [0, 10] over the height. */
function chart(
    y: readonly number[],
    series: { kind?: SeriesKind; curve?: Curve; connectGaps?: boolean } = {},
) {
    const data = createChartData();
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear", extent: [0, 10] },
            ],
            series: [
                {
                    id: "s",
                    kind: "line",
                    xAxisId: "x",
                    yAxisId: "y",
                    ...series,
                },
            ],
        },
        { extentOf: dataExtentOf(data) },
    );
    data.set("s", { x: y.map((_, i) => i), y: [...y] });
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.attach(fakeElement());
    const zoom = (from: number, to: number) => {
        expect(
            model.run("viewport.zoom", { axisId: "x", domain: [from, to] }).ok,
        ).toBe(true);
        const view = engine.get("view").series[0];
        if (!view) throw new Error("no series");
        return view;
    };
    return { data, model, engine, fake, zoom };
}

const STRAIGHT = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const pixelsOf = (points: Float32Array, length: number) =>
    Array.from(points.subarray(0, length * 2), (value) => Math.round(value));

describe("the segment entering the plot", () => {
    it("is drawn when no point of the series is inside the plot", () => {
        const view = chart(STRAIGHT).zoom(2.25, 2.75);
        // from the point before the plot (x = 2) to the point after it (x = 3)
        expect(view.start).toBe(2);
        expect(view.length).toBe(2);
        expect(view.path).toBe("M-500,320L1500,280");
    });

    it("comes from the last real point when the line runs over its gaps", () => {
        const y = [0, 1, GAP, GAP, 4, 5, GAP, 7, 8, 9];
        const connected = chart(y, { connectGaps: true });
        // the neighbours on both sides are gaps: the line still crosses from 1 to 4
        expect(connected.zoom(2.2, 2.8).path).toBe("M-2000,360L3000,240");
        // inside: 4 and 5; it enters from 1 and leaves to 7
        const view = connected.zoom(3.5, 5.5);
        expect(view.start).toBe(1);
        expect(view.path).toBe("M-1250,360L250,240L750,200L1750,120");
        // without connectGaps a gap is a break: nothing crosses it
        expect(chart(y).zoom(2.2, 2.8).path).toBe("");
        expect(chart(y).zoom(3.5, 5.5).path).toBe("M250,240L750,200");
    });

    it("reaches the area's base outside the plot too", () => {
        const y = [0, 1, GAP, GAP, 4, 5, GAP, 7, 8, 9];
        const view = chart(y, { kind: "area", connectGaps: true }).zoom(
            3.5,
            5.5,
        );
        expect(view.line).toBe("M-1250,360L250,240L750,200L1750,120");
        expect(view.path.startsWith("M-1250,400L-1250,360")).toBe(true);
        expect(view.path.endsWith("L1750,400Z")).toBe(true);
    });

    it("keeps a smooth curve's shape as the point before it leaves the plot", () => {
        // an uneven series: the tangent at a point depends on both its neighbours
        const y = [0, 9, 1, 8, 2, 7, 3, 6, 4, 5];
        const whole = chart(y, { curve: "monotone" });
        const zoomed = chart(y, { curve: "monotone" });
        const full = whole.zoom(0, 8.999);
        const near = zoomed.zoom(3.2, 5.2);
        // two points are kept past each edge: 2 and 3 before, 6 and 7 after
        expect(near.start).toBe(2);
        expect(near.length).toBe(6);
        // the y of the control points does not depend on the zoom along x: the segment from
        // x = 3 to x = 4 has the same ones in both views
        const controls = (path: string, index: number) => {
            const curves = path.split("C").slice(1);
            const numbers = (curves[index] ?? "").split(",").map(Number);
            return [numbers[1], numbers[3], numbers[5]].map((value) =>
                Math.round(value ?? Number.NaN),
            );
        };
        // in the full view the segment 3→4 is the fourth curve; in the zoomed one the second
        expect(controls(near.path, 1)).toEqual(controls(full.path, 3));
        expect(controls(near.path, 2)).toEqual(controls(full.path, 4));
    });

    it("is what the canvas painter strokes: the same points as the path", () => {
        const { engine, model, zoom } = chart(
            [0, 1, GAP, GAP, 4, 5, GAP, 7, 8, 9],
            { connectGaps: true },
        );
        const canvas = fakeCanvas();
        const painter = createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: fakeCanvasHost({ "--charts-color": "red" }).host,
        });
        const view = zoom(3.5, 5.5);
        painter.run("repaint");
        const traced = canvas.calls
            .slice(
                canvas.calls.map((call) => call.name).lastIndexOf("beginPath"),
            )
            .filter((call) => call.name === "moveTo" || call.name === "lineTo")
            .flatMap((call) =>
                call.args.map((value) => Math.round(Number(value))),
            );
        // the gaps are skipped by the tracer; every real point of the view is drawn, the two
        // outside the plot included
        expect(traced).toEqual([-1250, 360, 250, 240, 750, 200, 1750, 120]);
        // and they are the view's own points, the gaps left out
        const real: number[] = [];
        const pixels = pixelsOf(view.points, view.length);
        for (let i = 0; i < pixels.length; i += 2) {
            if (!Number.isNaN(pixels[i + 1])) {
                real.push(pixels[i] as number, pixels[i + 1] as number);
            }
        }
        expect(real).toEqual(traced);
        painter.destroy();
    });

    it("a view scrolled back is kept through an append only while its edge points stay", () => {
        const y = [0, 9, 1, 8, 2, 7, 3, 6, 4, 5];
        const { data, engine, zoom } = chart(y, { curve: "monotone" });
        // two points past the range's end that an append cannot change: 6 and 7 (8 is not last)
        const kept = zoom(3.2, 5.2);
        data.append("s", { x: [10], y: [1] });
        expect(engine.get("view").series[0]).toBe(kept);
        // the range's second point past its end is the last one, which an update may change
        const edge = zoom(6.2, 8.2);
        data.append("s", { x: [11], y: [2] });
        expect(engine.get("view").series[0]).not.toBe(edge);
    });
});
