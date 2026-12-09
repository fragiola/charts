// Epic E (#27, #28): the WebGL painter at volume. A big series is uploaded in chunks, so its first
// frame draws at once; and a zoom or pan step does no per-point work on the CPU at all.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createWebglPainter } from "../../src/webgl/create-webgl-painter.ts";
import { fakeGl, fakeWebglCanvas, fakeWebglHost } from "../fixtures/fake-gl.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";

/** A seeded generator, so a failure replays. */
function seeded(seed: number) {
    let state = seed;
    return () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
}

/** A Float64Array whose element reads are counted (per-point work reads the values). */
function counted(values: Float64Array, reads: { count: number }): Float64Array {
    return new Proxy(values, {
        get(target, key) {
            if (typeof key === "string" && /^\d+$/.test(key)) reads.count++;
            const value = Reflect.get(target, key, target);
            return typeof value === "function" ? value.bind(target) : value;
        },
    });
}

function setup(points: number, reads?: { count: number }) {
    const next = seeded(9);
    const data = createChartData();
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [{ id: "s", kind: "scatter", xAxisId: "x", yAxisId: "y" }],
        },
        { extentOf: dataExtentOf(data) },
    );
    const x = new Float64Array(points).map(() => next() * 100);
    const y = new Float64Array(points).map(() => next() * 100);
    data.set(
        "s",
        reads ? { x: counted(x, reads), y: counted(y, reads) } : { x, y },
        { sorted: false },
    );
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    const element = fakeElement();
    engine.adapter.attach(element);
    const gl = fakeGl();
    const host = fakeWebglHost(
        {
            "--charts-series-s-color": "blue",
            "--charts-point-size": "2",
        },
        gl.gl,
    );
    const painter = createWebglPainter({
        engine,
        model,
        canvas: fakeWebglCanvas(),
        host: host.host,
    });
    return { engine, model, gl, host, painter, fake, element };
}

describe("the WebGL painter at volume", () => {
    it("draws a big series' first chunk in the first frame, and the rest on the next frames", () => {
        const points = 700_000;
        const { gl, host, painter } = setup(points);
        // one buffer of the whole size, its first chunk written: the first frame has points
        expect(gl.named("bufferData")).toHaveLength(1);
        expect(gl.named("bufferData")[0]?.args[1]).toBe(points * 16);
        expect(gl.named("bufferSubData")).toHaveLength(1);
        const first = painter.get("paint-stats");
        expect(first.points).toBeGreaterThan(0);
        expect(first.points).toBeLessThan(points);
        expect(first.pending).toBe(true);
        expect(gl.named("drawArrays").at(-1)?.args.slice(1)).toEqual([
            0,
            first.points,
        ]);
        // the next frames upload the rest (here at once: the fake clock does not move) and draw it
        host.frame();
        const done = painter.get("paint-stats");
        expect(done.pending).toBe(false);
        expect(done.points).toBe(points);
        expect(gl.named("drawArrays").at(-1)?.args.slice(1)).toEqual([
            0,
            points,
        ]);
        // chunks are contiguous and cover the series once
        const offsets = gl
            .named("bufferSubData")
            .map((call) => call.args[1] as number);
        expect(offsets[0]).toBe(0);
        expect(new Set(offsets).size).toBe(offsets.length);
    });

    it("a zoom or pan step reads no point on the CPU: no geometry, no hit test, no upload", () => {
        const reads = { count: 0 };
        const { engine, gl, fake, element, painter } = setup(50_000, reads);
        // the pointer rests on the plot (its hover queried the points once)
        element.dispatchEvent(
            input("pointermove", { clientX: 500, clientY: 200 }),
        );
        fake.frame();
        expect(engine.get("hover")?.target).not.toBeNull();
        const paints = painter.get("paint-stats").paints;
        reads.count = 0;
        gl.clear();
        // a wheel zoom, step by step
        for (let step = 0; step < 10; step++) {
            element.dispatchEvent(
                input("wheel", { clientX: 500, clientY: 200, deltaY: -20 }),
            );
            fake.frame();
        }
        // a drag pan
        element.dispatchEvent(
            input("pointerdown", { clientX: 500, clientY: 200 }),
        );
        for (let step = 1; step <= 10; step++) {
            element.dispatchEvent(
                input("pointermove", {
                    clientX: 500 + step * 10,
                    clientY: 200,
                }),
            );
            fake.frame();
        }
        expect(engine.is("panning")).toBe(true);
        expect(painter.get("paint-stats").paints).toBeGreaterThan(paints + 15);
        expect(reads.count).toBe(0);
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(gl.named("bufferSubData")).toHaveLength(0);
    });

    it("a zoom or pan step of lines, curves, areas and bars uploads nothing and reads no value", () => {
        const reads = { count: 0 };
        const data = createChartData();
        const n = 20_000;
        const x = Float64Array.from({ length: n }, (_, i) => i);
        const wave = (phase: number) =>
            Float64Array.from(
                { length: n },
                (_, i) => 5 + Math.sin(i / 50 + phase),
            );
        const ids = [
            "line",
            "smooth",
            "steps",
            "joined",
            "area",
            "pile",
            "top",
        ];
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                    {
                        id: "band",
                        dimension: "x",
                        scale: "band",
                        categories: ["a", "b", "c", "d", "e", "f"],
                    },
                ],
                series: [
                    { id: "line", kind: "line", xAxisId: "x", yAxisId: "y" },
                    {
                        id: "smooth",
                        kind: "line",
                        xAxisId: "x",
                        yAxisId: "y",
                        curve: "monotone",
                    },
                    {
                        id: "steps",
                        kind: "line",
                        xAxisId: "x",
                        yAxisId: "y",
                        curve: "step-middle",
                    },
                    {
                        id: "joined",
                        kind: "line",
                        xAxisId: "x",
                        yAxisId: "y",
                        connectGaps: true,
                    },
                    { id: "area", kind: "area", xAxisId: "x", yAxisId: "y" },
                    {
                        id: "pile",
                        kind: "area",
                        xAxisId: "x",
                        yAxisId: "y",
                        stack: "s",
                    },
                    {
                        id: "top",
                        kind: "area",
                        xAxisId: "x",
                        yAxisId: "y",
                        stack: "s",
                    },
                    { id: "bars", kind: "bar", xAxisId: "band", yAxisId: "y" },
                ],
            },
            { extentOf: dataExtentOf(data) },
        );
        ids.forEach((id, index) => {
            data.set(id, {
                x: counted(x, reads),
                y: counted(wave(index), reads),
            });
        });
        data.set("bars", {
            x: counted(Float64Array.from([0, 1, 2, 3, 4, 5]), reads),
            y: counted(Float64Array.from([3, 5, 2, 6, 4, 1]), reads),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        const gl = fakeGl();
        const host = fakeWebglHost({ "--charts-color": "blue" }, gl.gl);
        const painter = createWebglPainter({
            engine,
            model,
            data,
            canvas: fakeWebglCanvas(),
            host: host.host,
        });
        expect(painter.get("unsupported")).toEqual([]);
        // every series is on the GPU: 3 fills, 7 strokes, the bars
        expect(gl.named("drawArraysInstanced")).toHaveLength(11);
        const paints = painter.get("paint-stats").paints;
        reads.count = 0;
        gl.clear();
        // zoom in step by step, on each axis, then pan
        for (let step = 1; step <= 10; step++) {
            model.run(
                "viewport.zoom",
                { axisId: "x", domain: [step * 500, n - step * 500] },
                { transient: true },
            );
            model.run(
                "viewport.zoom",
                { axisId: "band", domain: [step * 0.1, 6 - step * 0.1] },
                { transient: true },
            );
        }
        for (let step = 1; step <= 10; step++) {
            model.run(
                "viewport.zoom",
                { axisId: "x", domain: [5000 + step * 100, 6000 + step * 100] },
                { transient: true },
            );
        }
        expect(painter.get("paint-stats").paints).toBe(paints + 30);
        expect(gl.named("drawArraysInstanced")).toHaveLength(30 * 11);
        expect(reads.count).toBe(0);
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(gl.named("bufferSubData")).toHaveLength(0);
        // zoomed in on a sorted path, only the slots near the plot are drawn
        const line = gl
            .named("drawArraysInstanced")
            .filter((call) => call.args[0] === gl.gl.TRIANGLE_FAN)
            .at(-7);
        expect(line?.args[3]).toBeLessThan(n / 4);
        expect(line?.args[3]).toBeGreaterThan(1000);
    });
});
