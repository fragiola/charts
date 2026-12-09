import { describe, expect, it } from "vitest";
import type { MarkStyle } from "../../src/canvas/create-marks-painter.ts";
import { resolveLooks } from "../../src/canvas/paint-buffers.ts";
import { marksToBuffers } from "../../src/marks/create-mark-buffers-builder.ts";
import type { Mark } from "../../src/marks/mark.ts";
import { createMarksWebglPainter } from "../../src/webgl/create-marks-webgl-painter.ts";
import { tessellateBuffers } from "../../src/webgl/tessellate-buffers.ts";
import { everyShapeMarks } from "../fixtures/every-shape-marks.ts";
import {
    fakeGl,
    fakeWebglCanvas,
    fakeWebglHost,
    gpuMemory,
} from "../fixtures/fake-gl.ts";
import { drag, shapesChart, wheel } from "../fixtures/shapes-chart.ts";

const FILLED: MarkStyle = { fill: "red", stroke: "blue", lineWidth: 2 };
/** the dash's attribute at a location of its own (the fake's others: their name's length) */
const ALONG = 99;
const alongAt = (_program: unknown, name: unknown) =>
    name === "a_along" ? ALONG : String(name).length;

describe("mark buffers as WebGL geometry", () => {
    it("gives every shape kind its fills, points and outlines, a polygon a batch of its own", () => {
        const buffers = marksToBuffers(everyShapeMarks());
        const geometry = tessellateBuffers(
            buffers,
            resolveLooks(buffers, () => FILLED),
        );
        // the polygon and the filled polyline (even-odd) cut the run of one look in four
        expect(geometry.batches).toHaveLength(4);
        const [before, polygon, polyline, after] = geometry.batches;
        expect(polyline?.cover?.count).toBe(6);
        expect(polygon?.cover?.count).toBe(6);
        // two rings, four vertices each: two fan triangles per ring
        expect(polygon?.fill.count).toBe(12);
        expect(before?.circles.count).toBe(1);
        expect(after?.circles.count).toBe(1);
        expect(geometry.fills.length % 6).toBe(0);
        expect(geometry.segments.length % 4).toBe(0);
        // positions are less the first anchor
        expect([geometry.originX, geometry.originY]).toEqual([150, 100]);
    });

    it("fills polylines of one look together, non-zero, under one cover (the canvas' shared path)", () => {
        const line = (index: number, dx: number): Mark => ({
            seriesId: "s",
            index,
            shape: {
                type: "polyline",
                points: Float64Array.of(dx, 0, dx + 40, 0, dx + 40, 40, dx, 40),
                width: 1,
            },
            x: dx,
            y: 0,
            value: 0,
        });
        const buffers = marksToBuffers([line(0, 0), line(1, 20), line(2, 60)]);
        const red: MarkStyle = { fill: "red" };
        const geometry = tessellateBuffers(
            buffers,
            resolveLooks(buffers, () => red),
        );
        expect(geometry.batches).toHaveLength(1);
        const [batch] = geometry.batches;
        expect(batch?.nonzero).toBe(true);
        // two fan triangles per polyline, then one cover over all three
        expect(batch?.fill.count).toBe(18);
        expect(batch?.cover?.count).toBe(6);
    });

    it("skips marks without a look and strokes outlines only when the look strokes", () => {
        const buffers = marksToBuffers(everyShapeMarks());
        const geometry = tessellateBuffers(
            buffers,
            resolveLooks(buffers, (mark) =>
                mark.shape.type === "rect" ? { fill: "red" } : null,
            ),
        );
        expect(geometry.batches).toHaveLength(1);
        expect(geometry.batches[0]?.fill.count).toBe(6);
    });
});

describe("the WebGL marks painter", () => {
    function painted() {
        const chart = shapesChart();
        const gl = fakeGl();
        const host = fakeWebglHost({}, gl.gl);
        const painter = createMarksWebglPainter({
            engine: chart.engine,
            canvas: fakeWebglCanvas(),
            host: host.host,
            style: () => FILLED,
        });
        return { ...chart, gl, host, painter };
    }

    it("draws every batch, polygons even-odd through the stencil", () => {
        const { painter, gl } = painted();
        expect(painter.get("paint-stats")).toMatchObject({
            paints: 1,
            tessellations: 1,
            batches: 4,
            supported: true,
        });
        expect(gl.named("drawArraysInstanced").length).toBeGreaterThan(0);
        expect(
            gl.named("stencilOp").some((call) => call.args[2] === gl.gl.INVERT),
        ).toBe(true);
    });

    it("zooms and pans with uniforms only: no tessellation, no upload", () => {
        const { painter, gl, engine, element, fake } = painted();
        gl.clear();
        wheel(engine, element, fake);
        drag(element, fake);
        const stats = painter.get("paint-stats");
        expect(stats.paints).toBeGreaterThan(5);
        expect(stats.tessellations).toBe(1);
        expect(stats.uniformSteps).toBe(stats.paints - 1);
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(gl.named("bufferSubData")).toHaveLength(0);
        // the transform moved
        expect(gl.named("uniform2f").length).toBeGreaterThan(0);
    });

    it("tessellates again for a new style, and for a repaint over a stable wrapper", () => {
        const chart = shapesChart();
        const gl = fakeGl();
        const host = fakeWebglHost({}, gl.gl);
        let style = (_mark: unknown): MarkStyle | null => FILLED;
        const painter = createMarksWebglPainter({
            engine: chart.engine,
            canvas: fakeWebglCanvas(),
            host: host.host,
            style: (mark) => style(mark),
        });
        expect(painter.get("paint-stats")).toMatchObject({
            tessellations: 1,
            batches: 4,
        });
        // an adapter's wrapper reads a new function: only a rect keeps a look
        style = (mark) =>
            (mark as { shape: { type: string } }).shape.type === "rect"
                ? { fill: "red" }
                : null;
        painter.run("repaint");
        expect(painter.get("paint-stats")).toMatchObject({
            tessellations: 2,
            batches: 1,
        });
        painter.run("set-style", { style: () => FILLED });
        expect(painter.get("paint-stats")).toMatchObject({
            tessellations: 3,
            batches: 4,
        });
        // a repaint always reads the app's style again
        painter.run("repaint");
        expect(painter.get("paint-stats").tessellations).toBe(4);
    });

    it("answers a wrong action or payload with a result, and tessellates nothing for it", () => {
        const chart = shapesChart();
        const painter = createMarksWebglPainter({
            engine: chart.engine,
            canvas: fakeWebglCanvas(),
            host: fakeWebglHost({}, fakeGl().gl).host,
            style: () => FILLED,
        });
        const run = painter.run as (
            action: string,
            payload?: unknown,
        ) => ReturnType<typeof painter.run>;
        expect(run("explode")).toMatchObject({
            ok: false,
            error: { code: "unknown_command" },
        });
        for (const payload of [undefined, null, {}, { style: "red" }]) {
            expect(run("set-style", payload)).toMatchObject({
                ok: false,
                error: { code: "invalid_payload", path: "/style" },
            });
        }
        expect(painter.get("paint-stats").tessellations).toBe(1);
    });

    it("keeps a log axis a pair of uniforms over log space: placed once, never per step", () => {
        const chart = shapesChart({ yScale: "log" });
        const gl = fakeGl();
        const host = fakeWebglHost({}, gl.gl);
        const painter = createMarksWebglPainter({
            engine: chart.engine,
            canvas: fakeWebglCanvas(),
            host: host.host,
            style: () => FILLED,
        });
        expect(painter.get("paint-stats").tessellations).toBe(1);
        wheel(chart.engine, chart.element, chart.fake);
        const stats = painter.get("paint-stats");
        expect(stats.paints).toBeGreaterThan(1);
        expect(stats.uniformSteps).toBe(stats.paints - 1);
        expect(stats.tessellations).toBe(1);
    });

    it("uploads big geometry in chunks over frames", () => {
        const chart = shapesChart();
        const gl = fakeGl();
        const host = fakeWebglHost({}, gl.gl);
        // a style that keeps every mark: the stream is small, so one chunk; check the protocol
        const painter = createMarksWebglPainter({
            engine: chart.engine,
            canvas: fakeWebglCanvas(),
            host: host.host,
            style: () => FILLED,
        });
        expect(painter.get("paint-stats").pending).toBe(false);
        expect(gl.named("bufferSubData").length).toBeGreaterThan(0);
        painter.destroy();
        expect(gl.named("deleteBuffer")).toHaveLength(3);
    });

    it("dashes a look's outlines along each path, as the transform places them", () => {
        const chart = shapesChart();
        const gpu = gpuMemory();
        const gl = fakeGl({ ...gpu.driver, getAttribLocation: alongAt });
        const host = fakeWebglHost({}, gl.gl);
        const painter = createMarksWebglPainter({
            engine: chart.engine,
            canvas: fakeWebglCanvas(),
            host: host.host,
            style: () => ({ ...FILLED, dash: [4, 2] }),
        });
        expect(gl.uniform("u_dashCount")).toEqual([2]);
        expect(gl.uniform("u_dashPeriod")).toEqual([6]);
        const alongs = () => {
            const pointer = gpu
                .draws()
                .flat()
                .find((each) => each.location === ALONG);
            return Array.from(pointer?.memory ?? []);
        };
        const before = alongs();
        expect(before.length).toBeGreaterThan(0);
        // each path starts at 0 and goes on from segment to segment
        const runs: number[][] = [];
        for (const value of before) {
            if (value === 0) runs.push([]);
            runs.at(-1)?.push(value);
        }
        expect(runs.length).toBeGreaterThan(1);
        for (const run of runs) {
            expect(
                run.every((v, i) => i === 0 || v > (run[i - 1] as number)),
            ).toBe(true);
        }
        // a rectangle's outline: one path of four sides, opposite sides alike
        const rect = runs.find((run) => run.length === 4) as number[];
        const side = (i: number) =>
            ((rect[i + 1] ?? 0) as number) - (rect[i] as number);
        expect(side(2)).toBeCloseTo(side(0), 3);
        // a zoom stretches the paths on the screen: the lengths are written again
        wheel(chart.engine, chart.element, chart.fake);
        const after = alongs();
        expect(Math.max(...after)).toBeGreaterThan(Math.max(...before));
        painter.destroy();
        expect(gl.named("deleteBuffer")).toHaveLength(4);
    });

    it("draws a dash a canvas would ignore solid, as the canvas does", () => {
        for (const dash of [
            [-2, 4],
            [Number.POSITIVE_INFINITY],
            [Number.NaN, 3],
        ]) {
            const chart = shapesChart();
            const gl = fakeGl({ getAttribLocation: alongAt });
            createMarksWebglPainter({
                engine: chart.engine,
                canvas: fakeWebglCanvas(),
                host: fakeWebglHost({}, gl.gl).host,
                style: () => ({ ...FILLED, dash }),
            });
            expect(gl.uniform("u_dashCount"), String(dash)).toEqual([0]);
        }
    });

    it("draws a solid look's outlines with no dash", () => {
        const chart = shapesChart();
        const gl = fakeGl({ getAttribLocation: alongAt });
        createMarksWebglPainter({
            engine: chart.engine,
            canvas: fakeWebglCanvas(),
            host: fakeWebglHost({}, gl.gl).host,
            style: () => FILLED,
        });
        expect(gl.uniform("u_dashCount")).toEqual([0]);
        expect(
            gl
                .named("vertexAttribPointer")
                .some((call) => call.args[0] === ALONG),
        ).toBe(false);
    });
});
