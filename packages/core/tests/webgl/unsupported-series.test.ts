// What the WebGL series painter has no program for: it never draws a series wrong. A series it
// cannot draw right is left out and listed; the list is what Epic #16 has to fill.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createWebglPainter } from "../../src/webgl/create-webgl-painter.ts";
import { fakeGl, fakeWebglCanvas, fakeWebglHost } from "../fixtures/fake-gl.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

type Series = ChartDocument["series"][number];

function setup(series: readonly Series[], band = false) {
    const data = createChartData();
    const model = createChartModel(
        {
            version: 1,
            axes: [
                band
                    ? {
                          id: "x",
                          dimension: "x",
                          scale: "band",
                          categories: ["a", "b", "c", "d"],
                      }
                    : { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: series.map((entry) => ({
                xAxisId: "x",
                yAxisId: "y",
                ...entry,
            })),
        },
        { extentOf: dataExtentOf(data) },
    );
    const x = new Float64Array([0, 1, 2, 3]);
    for (const entry of series) {
        data.set(entry.id as string, { x, y: new Float64Array([1, 2, 3, 4]) });
    }
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({
        insets: { top: 0, bottom: 0, start: 0, end: 0 },
    });
    engine.adapter.attach(fakeElement());
    const gl = fakeGl();
    const tokens: Record<string, string> = { "--charts-line-width": "2" };
    for (const entry of series) {
        tokens[`--charts-series-${entry.id}-color`] = "red";
    }
    const host = fakeWebglHost(tokens, gl.gl);
    const painter = createWebglPainter({
        engine,
        model,
        canvas: fakeWebglCanvas(),
        host: host.host,
        kind: ["line", "area", "bar", "scatter"],
    });
    return { data, model, engine, gl, painter };
}

describe("the WebGL painter and the series it has no program for", () => {
    it("draws a straight line, and lists nothing", () => {
        const { gl, painter } = setup([{ id: "a", kind: "line" }]);
        expect(painter.get("unsupported")).toEqual([]);
        expect(gl.named("drawArraysInstanced")).toHaveLength(1);
    });

    it("leaves out a line with a curve or over its gaps, and says so: never a straight line in its place", () => {
        const { gl, painter } = setup([
            { id: "step", kind: "line", curve: "step-after" },
            { id: "smooth", kind: "line", curve: "monotone" },
            { id: "joined", kind: "line", connectGaps: true },
            { id: "plain", kind: "line" },
        ]);
        expect(painter.get("unsupported")).toEqual([
            { seriesId: "step", reason: "curve", drawn: false },
            { seriesId: "smooth", reason: "curve", drawn: false },
            { seriesId: "joined", reason: "connect-gaps", drawn: false },
        ]);
        // only the plain line was uploaded and drawn
        expect(gl.named("bufferData")).toHaveLength(1);
        expect(gl.named("drawArraysInstanced")).toHaveLength(1);
        expect(painter.get("paint-stats").points).toBe(4);
    });

    it("draws an area's line without its fill, and lists the fill", () => {
        const { gl, painter } = setup([{ id: "a", kind: "area" }]);
        expect(painter.get("unsupported")).toEqual([
            { seriesId: "a", reason: "area-fill", drawn: true },
        ]);
        expect(gl.named("drawArraysInstanced")).toHaveLength(1);
    });

    it("draws a stacked line at its layer's end: the layer's column is what it uploads", () => {
        const { engine, painter, gl } = setup([
            { id: "a", kind: "line", stack: "s" },
            { id: "b", kind: "line", stack: "s" },
        ]);
        expect(painter.get("unsupported")).toEqual([]);
        expect(gl.named("drawArraysInstanced")).toHaveLength(2);
        const b = engine.get("view").series[1];
        const run = b?.buffers.runs[0];
        expect(run?.kind === "polyline" && [...run.ys]).toEqual([2, 4, 6, 8]);
    });

    it("draws no bar, and lists every bar series", () => {
        const { gl, painter } = setup(
            [
                { id: "m", kind: "bar" },
                { id: "n", kind: "bar" },
            ],
            true,
        );
        expect(painter.get("unsupported")).toEqual([
            { seriesId: "m", reason: "bars", drawn: false },
            { seriesId: "n", reason: "bars", drawn: false },
        ]);
        expect(gl.named("drawArraysInstanced")).toHaveLength(0);
        expect(gl.named("drawArrays")).toHaveLength(0);
    });

    it("lists only the series of its kinds, and keeps the list while nothing changes", () => {
        const { model, painter } = setup([
            { id: "step", kind: "line", curve: "step-before" },
            { id: "plain", kind: "line" },
        ]);
        const first = painter.get("unsupported");
        expect(first).toHaveLength(1);
        model.run("viewport.zoom", { axisId: "x", domain: [0, 2] });
        expect(painter.get("unsupported")).toBe(first);
        model.run("series.hide", { seriesId: "step" });
        expect(painter.get("unsupported")).toEqual([]);
    });
});
