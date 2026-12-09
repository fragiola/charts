// An append costs the GPU its tail (Issue #14): a series that grows gets a buffer with room, and
// the appends that follow write only the new slots. What cannot take the tail path uploads again.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createWebglPainter } from "../../src/webgl/create-webgl-painter.ts";
import { fakeGl, fakeWebglCanvas, fakeWebglHost } from "../fixtures/fake-gl.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

type Series = Partial<ChartDocument["series"][number]>;

function setup(
    series: Series = {},
    options: { maxLength?: number; withData?: boolean } = {},
) {
    const data = createChartData(
        options.maxLength ? { maxLength: options.maxLength } : {},
    );
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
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
    data.set("s", {
        x: Float64Array.from({ length: 100 }, (_, i) => i),
        y: Float64Array.from({ length: 100 }, (_, i) => i % 7),
    });
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.attach(fakeElement());
    const gl = fakeGl();
    const host = fakeWebglHost({ "--charts-color": "red" }, gl.gl);
    const painter = createWebglPainter({
        engine,
        model,
        ...(options.withData === false ? {} : { data }),
        canvas: fakeWebglCanvas(),
        host: host.host,
    });
    let next = 100;
    const append = (count = 1) => {
        const x = Float64Array.from({ length: count }, (_, i) => next + i);
        next += count;
        data.append("s", { x, y: x.map((value) => value % 5) });
        fake.frame();
    };
    return { data, model, gl, painter, append, fake };
}

/** `[first slot, slots]` of each `bufferSubData`. */
const writes = (gl: ReturnType<typeof fakeGl>) =>
    gl
        .named("bufferSubData")
        .map((call) => [
            (call.args[1] as number) / 16,
            (call.args[4] as number) / 4,
        ]);

describe("the WebGL painter and appended data", () => {
    it("gives a series that grew room for as much again, then writes each append's tail alone", () => {
        const { gl, painter, append } = setup();
        gl.clear();
        // the first append: the series is known to grow, its buffer is made twice as long
        append();
        expect(gl.named("bufferData")).toHaveLength(1);
        expect(gl.named("bufferData")[0]?.args[1]).toBe(202 * 16);
        gl.clear();
        // from here on, the tail: the last point it had (an update rewrites it) and the new ones
        append(3);
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(writes(gl)).toEqual([[100, 4]]);
        append();
        expect(writes(gl).at(-1)).toEqual([103, 2]);
        const stats = painter.get("paint-stats");
        expect(stats.tailUploads).toBe(2);
        expect(stats.tailSlots).toBe(6);
        expect(stats.points).toBe(105);
        // every segment is drawn
        expect(gl.named("drawArraysInstanced").at(-1)?.args[3]).toBe(104);
    });

    it("rewrites the last point alone when it is updated", () => {
        const { gl, data, append, fake } = setup();
        append();
        gl.clear();
        data.update("s", { y: 42 });
        fake.frame();
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(writes(gl)).toEqual([[100, 1]]);
    });

    it("keeps a sliding window's slots: the head moves, the tail is written, until the room runs out", () => {
        const { gl, painter, append } = setup({}, { maxLength: 100 });
        append();
        // slots 0–199: the window slides through them
        gl.clear();
        for (let step = 0; step < 99; step++) append();
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(painter.get("paint-stats").tailUploads).toBe(99);
        expect(painter.get("paint-stats").points).toBe(100);
        // the window's first slot is where the draw starts: the attributes' offset
        const offsets = gl
            .named("vertexAttribPointer")
            .slice(-4)
            .map((call) => call.args[5]);
        expect(offsets).toEqual([99 * 16, 99 * 16 + 8, 100 * 16, 100 * 16 + 8]);
        // the last slot, then out of room: the window is uploaded again, at the buffer's start
        append();
        expect(gl.named("bufferData")).toHaveLength(0);
        append();
        expect(gl.named("bufferData")).toHaveLength(1);
        expect(gl.named("bufferData")[0]?.args[1]).toBe(200 * 16);
    });

    it("uploads the whole series again without the data store, and for a series it derives", () => {
        const blind = setup({}, { withData: false });
        blind.append();
        blind.gl.clear();
        blind.append();
        expect(blind.gl.named("bufferData")).toHaveLength(1);
        expect(blind.painter.get("paint-stats").tailUploads).toBe(0);
        for (const series of [
            { curve: "monotone" },
            { curve: "step-after" },
            { connectGaps: true },
            { kind: "area", stack: "pile" },
        ] as const) {
            const derived = setup(series);
            derived.append();
            derived.gl.clear();
            derived.append();
            expect(derived.gl.named("bufferData").length).toBeGreaterThan(0);
            expect(derived.painter.get("paint-stats").tailUploads).toBe(0);
        }
    });

    it("uploads again when the series is set anew", () => {
        const { gl, data, append, fake } = setup();
        append();
        gl.clear();
        data.set("s", {
            x: Float64Array.from([0, 1, 2]),
            y: Float64Array.from([1, 2, 3]),
        });
        fake.frame();
        expect(gl.named("bufferData")).toHaveLength(1);
        expect(gl.named("bufferData")[0]?.args[1]).toBe(3 * 16);
    });

    it("uploads again when the slots stop being the store's own: a series that grew, then changes how it is drawn", () => {
        // `connectGaps` drops the missing vertices: its slots are not the store's. Turned off,
        // the store's columns are the slots again, but the buffer still holds the others
        const gaps = setup({ connectGaps: true });
        gaps.data.set("s", {
            x: Float64Array.from({ length: 100 }, (_, i) => i),
            y: Float64Array.from({ length: 100 }, (_, i) =>
                i % 10 === 5 ? Number.NaN : i % 7,
            ),
        });
        gaps.fake.frame();
        // (it grows: its buffer has room, which is what a tail needs)
        gaps.append();
        gaps.gl.clear();
        expect(
            gaps.model.run("series.set", { seriesId: "s", connectGaps: false })
                .ok,
        ).toBe(true);
        gaps.fake.frame();
        expect(gaps.gl.named("bufferData").length).toBeGreaterThan(0);
        expect(writes(gaps.gl)[0]).toEqual([0, 101]);
        expect(gaps.painter.get("paint-stats").tailUploads).toBe(0);

        // a scatter that becomes a line: the path's own index (its samples, its steps of x, its
        // levels) is made at an upload, never by a tail
        const kind = setup({ kind: "scatter" });
        kind.append();
        kind.append();
        expect(kind.painter.get("paint-stats").tailUploads).toBe(1);
        kind.gl.clear();
        expect(
            kind.model.run("series.set", { seriesId: "s", kind: "line" }).ok,
        ).toBe(true);
        kind.fake.frame();
        expect(kind.gl.named("bufferData").length).toBeGreaterThan(0);
        expect(writes(kind.gl)[0]).toEqual([0, 102]);
        expect(kind.painter.get("paint-stats").tailUploads).toBe(1);
    });

    it("goes on uploading a big series that grows meanwhile: an append does not start it over", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [{ id: "s", kind: "line", xAxisId: "x", yAxisId: "y" }],
            },
            { extentOf: dataExtentOf(data) },
        );
        // five chunks of values
        const points = 5 * (1 << 18);
        data.set("s", {
            x: Float64Array.from({ length: points }, (_, i) => i),
            y: Float64Array.from({ length: points }, (_, i) => i % 7),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        const gl = fakeGl();
        const host = fakeWebglHost({ "--charts-color": "red" }, gl.gl);
        // a clock that moves: a frame's budget holds one chunk
        let time = 0;
        const painter = createWebglPainter({
            engine,
            model,
            data,
            canvas: fakeWebglCanvas(),
            host: { ...host.host, now: () => (time += 5) },
        });
        expect(painter.get("paint-stats").pending).toBe(true);
        // a point a frame, as a feed appends them
        let next = points;
        for (let frame = 0; frame < 12; frame++) {
            data.append("s", {
                x: Float64Array.of(next),
                y: Float64Array.of(next % 5),
            });
            next++;
            fake.frame();
            host.frame();
        }
        const stats = painter.get("paint-stats");
        expect(stats.pending).toBe(false);
        expect(stats.points).toBe(next);
        // every slot was written, the last ones as tails
        const end = Math.max(
            ...gl
                .named("bufferSubData")
                .filter((call) => call.args[3] === 0)
                .map(
                    (call) =>
                        (call.args[1] as number) / 16 +
                        (call.args[4] as number) / 4,
                ),
        );
        expect(end).toBe(next);
    });
});
