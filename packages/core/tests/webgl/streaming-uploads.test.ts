// A stream on the WebGL painter (Issue #36): a series it derives (a curve, `connectGaps`, a stack,
// a log axis) or draws without the data store is written from the first slot that changed, into
// the buffer it has, so a big one fed a point a frame finishes its upload instead of starting over
// at every append; and an update that lowers the last x keeps the path's x ascending.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createWebglPainter } from "../../src/webgl/create-webgl-painter.ts";
import { seriesGeometry } from "../../src/webgl/series-geometry.ts";
import { fakeGl, fakeWebglCanvas, fakeWebglHost } from "../fixtures/fake-gl.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

type Series = Partial<ChartDocument["series"][number]>;

/** A slot's `[first, slots]` per `bufferSubData` into the values' buffers (not the levels'). */
const writes = (gl: ReturnType<typeof fakeGl>) =>
    gl
        .named("bufferSubData")
        .map(
            (call) =>
                [
                    (call.args[1] as number) / 16,
                    (call.args[4] as number) / 4,
                ] as const,
        );

function setup(
    points: number,
    series: Series = {},
    options: {
        withData?: boolean;
        log?: boolean;
        maxLength?: number;
        /** the clock's step per reading: 5 holds a chunk in a frame's budget */
        tick?: number;
    } = {},
) {
    const data = createChartData(
        options.maxLength ? { maxLength: options.maxLength } : {},
    );
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                {
                    id: "y",
                    dimension: "y",
                    scale: options.log ? "log" : "linear",
                },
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
    const yOf = (x: number) => (x % 10 === 5 ? Number.NaN : (x % 7) + 1);
    data.set("s", {
        x: Float64Array.from({ length: points }, (_, i) => i),
        y: Float64Array.from({ length: points }, (_, i) => yOf(i)),
    });
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.attach(fakeElement());
    const gpu = gpuMemory();
    const gl = fakeGl(gpu.driver);
    const host = fakeWebglHost({ "--charts-color": "red" }, gl.gl);
    let time = 0;
    const painter = createWebglPainter({
        engine,
        model,
        ...(options.withData === false ? {} : { data }),
        canvas: fakeWebglCanvas(),
        host: { ...host.host, now: () => (time += options.tick ?? 5) },
    });
    let next = points;
    /** one point appended, then the engine's and the painter's frames */
    const append = () => {
        data.append("s", {
            x: Float64Array.of(next),
            y: Float64Array.of(yOf(next)),
        });
        next++;
        fake.frame();
        host.frame();
    };
    /**
     * Whether the buffers the last line draw read hold the series' values as they are now: each
     * slot's place (less the first's: the painter's origin is its own), and its tangents.
     */
    const holdsTheValues = () => {
        const series = engine.get("view").series[0];
        if (!series) throw new Error("no series");
        const geometry = seriesGeometry(series.buffers, series.transform);
        const [values, , , , extras] = gpu.lastLineDraw();
        if (!geometry || !values) throw new Error("nothing drawn");
        const at = values.offset / 16;
        const slot = (memory: Float32Array, i: number, part: number) =>
            (memory[(at + i) * 4 + part] as number) +
            (memory[(at + i) * 4 + part + 2] as number);
        const close = (a: number, b: number) =>
            (Number.isNaN(a) && Number.isNaN(b)) ||
            Math.abs(a - b) <= 1e-6 * (1 + Math.abs(b));
        for (let i = 0; i < geometry.length; i++) {
            for (const [part, own] of [
                [0, geometry.x],
                [1, geometry.y],
            ] as const) {
                const gpuValue =
                    slot(values.memory, i, part) - slot(values.memory, 0, part);
                const expected = (own[i] as number) - (own[0] as number);
                if (!close(gpuValue, expected))
                    return `slot ${i}, part ${part}`;
            }
            if (geometry.slope && extras) {
                const tangent = extras.memory[(at + i) * 4 + 2] as number;
                if (tangent !== Math.fround(geometry.slope[i] as number)) {
                    return `slot ${i}, tangent`;
                }
            }
        }
        return true;
    };
    return {
        data,
        model,
        engine,
        gl,
        painter,
        append,
        fake,
        host,
        holdsTheValues,
    };
}

/**
 * A driver that keeps what is written to each buffer, and the buffers and offsets the attributes
 * of the last line draw (a capsule fan) read: the values, then a path's extras.
 */
function gpuMemory() {
    const memory = new Map<unknown, Float32Array>();
    let bound: unknown;
    let pointers: { memory: Float32Array; offset: number }[] = [];
    let lastLine: typeof pointers = [];
    const driver = {
        bindBuffer: (_target: unknown, buffer: unknown) => {
            bound = buffer;
        },
        bufferData: (_target: unknown, size: unknown) => {
            memory.set(bound, new Float32Array((size as number) / 4));
        },
        bufferSubData: (...args: unknown[]) => {
            const [, offset, source, from = 0, length] = args as [
                unknown,
                number,
                Float32Array,
                number,
                number,
            ];
            memory
                .get(bound)
                ?.set(source.subarray(from, from + length), offset / 4);
        },
        useProgram: () => {
            pointers = [];
        },
        vertexAttribPointer: (...args: unknown[]) => {
            pointers.push({
                memory: memory.get(bound) ?? new Float32Array(),
                offset: args[5] as number,
            });
        },
        // (an area's fill is drawn before its line: the last draw is the line's)
        drawArraysInstanced: () => {
            if (pointers.length >= 4) lastLine = pointers;
        },
    };
    return {
        driver,
        /** `[from hi, from lo, to hi, to lo, from base, from slope, ...]` of the last line draw */
        lastLineDraw: () => lastLine,
    };
}

const DERIVED: readonly (readonly [string, Series, { log?: boolean }])[] = [
    ["a monotone curve", { curve: "monotone" }, {}],
    ["a step curve", { curve: "step-after" }, {}],
    ["connectGaps", { connectGaps: true }, {}],
    ["a stacked area", { kind: "area", stack: "pile" }, {}],
    ["a log axis", {}, { log: true }],
];

describe("the WebGL painter and a stream it derives", () => {
    for (const [name, series, options] of DERIVED) {
        it(`writes an append's tail alone for ${name}`, () => {
            const { gl, painter, append, holdsTheValues } = setup(
                100,
                series,
                options,
            );
            append();
            expect(holdsTheValues()).toBe(true);
            gl.clear();
            const before = painter.get("paint-stats");
            append();
            expect(gl.named("bufferData")).toHaveLength(0);
            // at most the slots a vertex makes, from the last one the GPU had
            const values = writes(gl).filter(([, slots]) => slots > 0);
            expect(values.length).toBeGreaterThan(0);
            for (const [first] of values) expect(first).toBeGreaterThan(80);
            const after = painter.get("paint-stats");
            expect(after.tailUploads).toBe(before.tailUploads + 1);
            expect(after.uploads).toBe(before.uploads);
            expect(holdsTheValues()).toBe(true);
            for (let step = 0; step < 12; step++) {
                append();
                expect(holdsTheValues()).toBe(true);
            }
        });

        it(`finishes uploading a big series fed a point a frame, for ${name}`, () => {
            const points = 2 * (1 << 18) + 1000;
            const { painter, append } = setup(points, series, options);
            expect(painter.get("paint-stats").pending).toBe(true);
            for (let frame = 0; frame < 8; frame++) append();
            const stats = painter.get("paint-stats");
            expect(stats.pending).toBe(false);
            // the first append makes room for as much again; none after it starts over
            expect(stats.uploads).toBe(2);
        });
    }

    it("finishes uploading a big series without the data store, and draws it whole until the next is", () => {
        const points = 2 * (1 << 18) + 1000;
        const { painter, append, gl } = setup(points, {}, { withData: false });
        // the first upload: whole after a few frames
        for (let frame = 0; frame < 4; frame++) append();
        let drawn = painter.get("paint-stats").points;
        expect(drawn).toBeGreaterThan(points);
        // then every frame draws a whole upload (the last one while the next arrives), newer
        // and newer: never a first chunk
        for (let frame = 0; frame < 16; frame++) {
            append();
            const now = painter.get("paint-stats").points;
            expect(now).toBeGreaterThanOrEqual(drawn);
            drawn = now;
        }
        expect(drawn).toBeGreaterThan(points + 4);
        // the last whole upload is freed when the next one is whole: two at most on the GPU
        expect(gl.live().buffers).toBeLessThanOrEqual(4);
    });

    it("keeps a dropped head's slots: a window that slides writes its tail", () => {
        const { gl, painter, append, holdsTheValues } = setup(
            100,
            { curve: "monotone" },
            { maxLength: 100 },
        );
        append();
        gl.clear();
        for (let step = 0; step < 20; step++) {
            append();
            // every slot of the window as it is now, its first vertices' tangents too
            expect(holdsTheValues()).toBe(true);
        }
        expect(gl.named("bufferData")).toHaveLength(0);
        // the tail, and the new first vertices' tangents (a run's end, now)
        for (const [first, slots] of writes(gl).filter(([, n]) => n > 0)) {
            if (slots <= 2 && first <= 90) continue;
            expect(first).toBeGreaterThan(90);
        }
        expect(painter.get("paint-stats").points).toBe(100);
    });
});

describe("the WebGL painter and an update of the last point", () => {
    it("keeps the path's x ascending when the update lowers the last x", () => {
        // enough slots for the painter's own index of x (a sample every 1 024 slots)
        const { data, model, gl, append, fake } = setup(8000);
        append();
        const drawn = () =>
            gl.named("drawArraysInstanced").at(-1)?.args[3] as number;
        data.update("s", { x: 7999.5 });
        fake.frame();
        gl.clear();
        // zoomed on a tenth of it: the slots in sight, found in the index, are drawn
        model.run(
            "viewport.zoom",
            { axisId: "x", domain: [1000, 1800] },
            { transient: true },
        );
        expect(drawn()).toBeLessThan(4000);
    });
});
