// Every v1 mark has a program on the WebGL series painter (Issue #14): lines with round joins,
// curves and `connectGaps`, areas with their fill, bars. What a driver cannot draw is listed and
// left out, never drawn wrong.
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

function setup(
    series: readonly Series[],
    options: {
        band?: boolean;
        y?: Float64Array;
        /** every series' `fields.base` (a range) */
        base?: Float64Array;
        /** every series' `fields.size` (a bubble) */
        size?: Float64Array;
        tokens?: Record<string, string>;
        driver?: Parameters<typeof fakeGl>[0];
        kind?: Series["kind"][];
    } = {},
) {
    const data = createChartData();
    const model = createChartModel(
        {
            version: 1,
            axes: [
                options.band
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
        data.set(entry.id as string, {
            x,
            y: options.y ?? new Float64Array([1, 2, 3, 4]),
            ...(options.base ? { fields: { base: options.base } } : {}),
            ...(options.size ? { fields: { size: options.size } } : {}),
        });
    }
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({
        insets: { top: 0, bottom: 0, start: 0, end: 0 },
    });
    engine.adapter.attach(fakeElement());
    const gl = fakeGl(options.driver);
    const tokens: Record<string, string> = {
        "--charts-line-width": "2",
        ...options.tokens,
    };
    for (const entry of series) {
        tokens[`--charts-series-${entry.id}-color`] = "red";
    }
    const host = fakeWebglHost(tokens, gl.gl);
    const painter = createWebglPainter({
        engine,
        model,
        canvas: fakeWebglCanvas(),
        host: host.host,
        ...(options.kind ? { kind: options.kind } : {}),
    });
    return { data, model, engine, gl, painter };
}

/** The slots a `bufferData` call made room for (16 bytes each). */
const slots = (call: { args: readonly unknown[] } | undefined) =>
    (call?.args[1] as number) / 16;

describe("the WebGL painter's programs", () => {
    it("draws a straight line as one capsule per segment, and lists nothing", () => {
        const { gl, painter } = setup([{ id: "a", kind: "line" }]);
        expect(painter.get("unsupported")).toEqual([]);
        const draws = gl.named("drawArraysInstanced");
        expect(draws).toHaveLength(1);
        expect(draws[0]?.args).toEqual([gl.gl.TRIANGLE_FAN, 0, 10, 3]);
        expect(gl.uniform("u_curve")).toEqual([0]);
    });

    it("draws every kind by default", () => {
        const { gl, painter } = setup([
            { id: "a", kind: "area" },
            { id: "l", kind: "line" },
            { id: "s", kind: "scatter" },
        ]);
        expect(gl.named("drawArraysInstanced")).toHaveLength(3);
        expect(gl.named("drawArrays")).toHaveLength(1);
        expect(painter.get("paint-stats").points).toBe(12);
    });

    it("draws a step curve through its corners and a line over its gaps without them", () => {
        const { gl, painter } = setup(
            [
                { id: "after", kind: "line", curve: "step-after" },
                { id: "middle", kind: "line", curve: "step-middle" },
                { id: "joined", kind: "line", connectGaps: true },
                { id: "plain", kind: "line" },
            ],
            { y: new Float64Array([1, Number.NaN, 3, 4]) },
        );
        expect(painter.get("unsupported")).toEqual([]);
        // the vertices and their corners (one valid pair: one corner, or two), the three vertices
        // that are there, the four as they are
        expect(gl.named("bufferData").map(slots)).toEqual([5, 6, 3, 4]);
        expect(
            gl.named("drawArraysInstanced").map((call) => call.args[3]),
        ).toEqual([4, 5, 2, 3]);
        expect(painter.get("paint-stats").points).toBe(18);
    });

    it("draws a monotone curve in pieces from its tangents: a second buffer, more instances", () => {
        const { gl, model } = setup([
            { id: "smooth", kind: "line", curve: "monotone" },
        ]);
        // the values and, slot for slot, the tangents
        expect(gl.named("bufferData").map(slots)).toEqual([4, 4]);
        expect(gl.uniform("u_curve")).toEqual([1]);
        const [subs] = gl.uniform("u_subs") as number[];
        expect(subs).toBeGreaterThan(1);
        expect(gl.named("drawArraysInstanced")[0]?.args[3]).toBe(
            3 * (subs as number),
        );
        // the attributes advance once per piece
        expect(
            gl
                .named("vertexAttribDivisor")
                .every((call) => call.args[1] === subs),
        ).toBe(true);
        // a zoom changes the pieces, never the buffers
        gl.clear();
        model.run("viewport.zoom", { axisId: "x", domain: [1, 1.5] });
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(gl.named("bufferSubData")).toHaveLength(0);
        expect(gl.named("drawArraysInstanced")).toHaveLength(1);
    });

    it("fills an area down to its base's pixel, then strokes its line", () => {
        const { gl, painter } = setup([{ id: "a", kind: "area" }], {
            tokens: { "--charts-area-opacity": "0.5" },
        });
        expect(painter.get("unsupported")).toEqual([]);
        const draws = gl.named("drawArraysInstanced");
        expect(draws.map((call) => call.args)).toEqual([
            [gl.gl.TRIANGLE_STRIP, 0, 5, 3],
            [gl.gl.TRIANGLE_FAN, 0, 10, 3],
        ]);
        expect(gl.uniform("u_baseMode")).toEqual([0]);
        // zero is under the domain here: the base is the domain's low end, the plot's bottom
        expect(gl.uniform("u_basePx")).toEqual([400]);
        const colors = gl.named("uniform4f").map((call) => call.args.slice(1));
        expect(colors).toEqual([
            [1, 0, 0, 0.5],
            [1, 0, 0, 1],
        ]);
    });

    it("fills a stacked area down to the layer below: a base per vertex", () => {
        const { engine, gl } = setup([
            { id: "a", kind: "area", stack: "s" },
            { id: "b", kind: "area", stack: "s" },
        ]);
        const b = engine.get("view").series[1];
        const run = b?.buffers.runs[0];
        expect(run?.kind === "polyline" && [...run.ys]).toEqual([2, 4, 6, 8]);
        // each series: its values and its bases
        expect(gl.named("bufferData").map(slots)).toEqual([4, 4, 4, 4]);
        expect(gl.uniform("u_baseMode")).toEqual([1]);
        expect(gl.named("drawArraysInstanced")).toHaveLength(4);
    });

    it("fills a range area down to its base column, a base per vertex, and lists nothing", () => {
        const base = new Float64Array([0, 1, 1, 2]);
        const { gl, painter } = setup([{ id: "a", kind: "area" }], { base });
        expect(painter.get("unsupported")).toEqual([]);
        // its values and its bases
        expect(gl.named("bufferData").map(slots)).toEqual([4, 4]);
        expect(gl.uniform("u_baseMode")).toEqual([1]);
    });

    it("draws a rule's stems with the line program (three slots a rule), and says when its caps or heads are asked for", () => {
        const base = new Float64Array([0, 1, 1, 2]);
        const { gl, painter } = setup([{ id: "r", kind: "rule" }], { base });
        expect(painter.get("unsupported")).toEqual([]);
        // the base end, the value end and a break, per rule: one upload
        expect(gl.named("bufferData").map(slots)).toEqual([12]);
        expect(gl.named("drawArraysInstanced").length).toBeGreaterThan(0);
        for (const token of ["cap", "value-point-size", "base-point-size"]) {
            const ends = setup([{ id: "r", kind: "rule" }], {
                base,
                tokens: { [`--charts-${token}`]: "6" },
            });
            expect(ends.painter.get("unsupported")).toEqual([
                { seriesId: "r", reason: "rule-ends", drawn: true },
            ]);
        }
    });

    it("leaves a sized scatter (bubbles) out and lists it: no program for a radius per point", () => {
        const size = new Float64Array([1, 4, 9, 16]);
        const { gl, painter } = setup(
            [
                { id: "s", kind: "scatter" },
                { id: "a", kind: "line" },
            ],
            { size },
        );
        expect(painter.get("unsupported")).toEqual([
            { seriesId: "s", reason: "size", drawn: false },
        ]);
        // the line alone is uploaded
        expect(gl.named("bufferData").map(slots)).toEqual([4]);
    });

    it("draws floating bars from their bases, and lists nothing", () => {
        const { engine, gl, painter } = setup([{ id: "r", kind: "bar" }], {
            band: true,
            base: new Float64Array([0.5, 3, 1, 2]),
        });
        expect(painter.get("unsupported")).toEqual([]);
        const bars = engine.get("view").series[0]?.bars ?? [];
        expect(bars.map((bar) => bar.base)).toEqual([0.5, 3, 1, 2]);
        expect(gl.named("drawArraysInstanced")).toHaveLength(1);
        expect(painter.get("paint-stats").points).toBe(4);
    });

    it("draws a bar series as one rectangle per bar that has a value, on device pixels", () => {
        const { gl, painter, model } = setup(
            [
                { id: "m", kind: "bar" },
                { id: "n", kind: "bar" },
            ],
            {
                band: true,
                y: new Float64Array([1, Number.NaN, 0, 4]),
                tokens: {
                    "--charts-bar-opacity": "0.5",
                    "--charts-bar-radius": "3",
                },
            },
        );
        expect(painter.get("unsupported")).toEqual([]);
        // two corners per bar; the missing value and the bar of no height are not bars
        expect(gl.named("bufferData").map(slots)).toEqual([4, 4]);
        expect(
            gl.named("drawArraysInstanced").map((call) => call.args),
        ).toEqual([
            [gl.gl.TRIANGLE_STRIP, 0, 4, 2],
            [gl.gl.TRIANGLE_STRIP, 0, 4, 2],
        ]);
        expect(gl.uniform("u_device")).toEqual([1, 1]);
        expect(gl.uniform("u_radius")).toEqual([3]);
        expect(gl.uniform("u_color")).toEqual([1, 0, 0, 0.5]);
        expect(painter.get("paint-stats").points).toBe(4);
        // a zoom of the band axis is uniforms too
        gl.clear();
        model.run("viewport.zoom", { axisId: "x", domain: [1, 3] });
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(gl.named("bufferSubData")).toHaveLength(0);
        expect(gl.named("drawArraysInstanced")).toHaveLength(2);
    });

    it("blends a translucent line once per pixel where the context has a stencil", () => {
        const faded = setup(
            [
                { id: "a", kind: "line" },
                { id: "b", kind: "line" },
            ],
            {
                driver: { getContextAttributes: () => ({ stencil: true }) },
                tokens: { "--charts-unselected-opacity": "0.5" },
            },
        );
        faded.gl.clear();
        faded.model.run("selection.set", {
            points: [{ seriesId: "b", index: 0 }],
        });
        // only the faded line takes the stencil
        expect(faded.gl.named("stencilFunc")).toHaveLength(1);
        expect(faded.gl.named("stencilFunc")[0]?.args.slice(1)).toEqual([
            1, 0xff,
        ]);
    });

    it("leaves out points larger than the driver draws, and says so", () => {
        const { gl, painter, model } = setup(
            [
                { id: "s", kind: "scatter" },
                { id: "l", kind: "line" },
            ],
            {
                driver: { getParameter: () => new Float32Array([1, 8]) },
                tokens: { "--charts-point-size": "12" },
            },
        );
        const first = painter.get("unsupported");
        expect(first).toEqual([
            { seriesId: "s", reason: "point-size", drawn: false },
        ]);
        expect(gl.named("drawArrays")).toHaveLength(0);
        expect(gl.named("drawArraysInstanced")).toHaveLength(1);
        // the same array while nothing about it changes
        model.run("viewport.zoom", { axisId: "x", domain: [0, 2] });
        expect(painter.get("unsupported")).toBe(first);
        model.run("series.hide", { seriesId: "s" });
        expect(painter.get("unsupported")).toEqual([]);
    });

    it("draws only the series of its kinds", () => {
        const { gl, painter } = setup(
            [
                { id: "a", kind: "area" },
                { id: "l", kind: "line" },
            ],
            { kind: ["line"] },
        );
        expect(gl.named("drawArraysInstanced")).toHaveLength(1);
        expect(painter.get("paint-stats").points).toBe(4);
    });

    it("fills a dense area a pixel at a time: one vertex in several, by the attributes' stride", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [{ id: "a", kind: "area", xAxisId: "x", yAxisId: "y" }],
            },
            { extentOf: dataExtentOf(data) },
        );
        const n = 10_000;
        data.set("a", {
            x: Float64Array.from({ length: n }, (_, i) => i),
            y: Float64Array.from({ length: n }, (_, i) => 1 + (i % 9)),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({
            insets: { top: 0, bottom: 0, start: 0, end: 0 },
        });
        engine.adapter.attach(fakeElement());
        const gl = fakeGl();
        const host = fakeWebglHost({ "--charts-color": "red" }, gl.gl);
        createWebglPainter({
            engine,
            model,
            canvas: fakeWebglCanvas(),
            host: host.host,
        });
        // 10 000 vertices on 1 000 device pixels, a little over a tenth of a pixel apart: the
        // fill takes one in nine, the line every one
        const [fill, line] = gl.named("drawArraysInstanced");
        expect(fill?.args).toEqual([gl.gl.TRIANGLE_STRIP, 0, 5, 1111]);
        expect(line?.args[3]).toBe(9999);
        const strides = gl
            .named("vertexAttribPointer")
            .map((call) => call.args[4]);
        expect(strides.slice(0, 4)).toEqual([144, 144, 144, 144]);
        expect(strides.slice(-4)).toEqual([16, 16, 16, 16]);
        // zoomed to where every vertex has its pixels, every vertex is taken, and nothing is uploaded
        gl.clear();
        model.run("viewport.zoom", { axisId: "x", domain: [100, 600] });
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(gl.named("bufferSubData")).toHaveLength(0);
        expect(gl.named("vertexAttribPointer")[0]?.args[4]).toBe(16);
    });

    it("never asks for a stride WebGL refuses: a very dense area's fill takes one vertex in fifteen at most", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [{ id: "a", kind: "area", xAxisId: "x", yAxisId: "y" }],
            },
            { extentOf: dataExtentOf(data) },
        );
        const n = 100_000;
        data.set("a", {
            x: Float64Array.from({ length: n }, (_, i) => i),
            y: Float64Array.from({ length: n }, (_, i) => 1 + (i % 9)),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({
            insets: { top: 0, bottom: 0, start: 0, end: 0 },
        });
        engine.adapter.attach(fakeElement());
        const gl = fakeGl();
        const host = fakeWebglHost({ "--charts-color": "red" }, gl.gl);
        createWebglPainter({
            engine,
            model,
            canvas: fakeWebglCanvas(),
            host: host.host,
        });
        // 100 vertices a device pixel. WebGL takes a stride of 255 bytes at most
        // (`vertexAttribPointer` is an INVALID_VALUE beyond, and the draw that follows draws
        // nothing): fifteen slots of sixteen bytes
        const strides = gl
            .named("vertexAttribPointer")
            .map((call) => call.args[4] as number);
        expect(Math.max(...strides)).toBe(240);
        const [fill] = gl.named("drawArraysInstanced");
        expect(fill?.args).toEqual([gl.gl.TRIANGLE_STRIP, 0, 5, 6666]);
    });
});
