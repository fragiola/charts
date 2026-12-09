// A dense line's level of detail in WebGL (Issue #15): each level keeps the slots of every block's
// lowest and highest value, made at upload and brought up to date by an append's tail; a frame
// takes the coarsest level whose blocks are at most half a device pixel wide by the attributes'
// offset, so a zoom or a pan still uploads nothing and reads no value.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createWebglPainter } from "../../src/webgl/create-webgl-painter.ts";
import {
    createLineLevels,
    extendLineLevels,
    LEVEL_BASE,
    LEVEL_FACTOR,
    LEVEL_MIN_BLOCKS,
    type LineLevels,
    lineLevelAt,
} from "../../src/webgl/line-levels.ts";
import { fakeGl, fakeWebglCanvas, fakeWebglHost } from "../fixtures/fake-gl.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

/** A seeded generator, so a failure replays. */
function seeded(seed: number) {
    let state = seed;
    return () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
}

/** The lowest and highest values of the slots `[from, to)`, read one by one. */
function extremes(y: Float64Array, from: number, to: number) {
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (let slot = from; slot < to; slot++) {
        min = Math.min(min, y[slot] as number);
        max = Math.max(max, y[slot] as number);
    }
    return [min, max];
}

/** Every block of every level holds its slots' lowest and highest value, the earlier first. */
function expectExact(
    levels: LineLevels,
    y: Float64Array,
    first: number,
    length: number,
) {
    levels.picks.forEach((picks, level) => {
        const size = levels.sizes[level] as number;
        for (
            let block = Math.ceil(first / size);
            block * size < length;
            block++
        ) {
            const a = picks[block * 2] as number;
            const b = picks[block * 2 + 1] as number;
            const start = block * size;
            const stop = Math.min(start + size, length);
            expect(a).toBeGreaterThanOrEqual(start);
            expect(b).toBeLessThan(stop);
            expect(a).toBeLessThanOrEqual(b);
            expect(
                [y[a - first] as number, y[b - first] as number].sort(
                    (p, q) => p - q,
                ),
            ).toEqual(extremes(y, start - first, stop - first));
        }
    });
}

describe("a line's levels", () => {
    it("has none for a buffer too short for one, and a sixth of the slots at most", () => {
        expect(
            createLineLevels(LEVEL_BASE * LEVEL_MIN_BLOCKS - LEVEL_BASE),
        ).toBeUndefined();
        const levels = createLineLevels(1_000_000);
        expect(levels?.sizes).toEqual([16, 64, 256, 1024, 4096]);
        expect(levels?.offsets[0]).toBe(0);
        expect(levels?.offsets[1]).toBe(125_000);
        expect(levels?.slots).toBeLessThan(1_000_000 / 6 + 16);
    });

    it("keeps each block's lowest and highest value, in slot order, at every level", () => {
        const next = seeded(3);
        const n = 70_001;
        const y = Float64Array.from({ length: n }, () => next() * 100);
        const levels = createLineLevels(n) as LineLevels;
        const changed = extendLineLevels(levels, y, 0, 0, n);
        expect(changed[0]).toEqual([0, Math.ceil(n / 16)]);
        expect(changed).toHaveLength(levels.sizes.length);
        expectExact(levels, y, 0, n);
    });

    it("is the same whether the slots arrive at once, in chunks or a point at a time", () => {
        const next = seeded(5);
        const n = 9_000;
        const y = Float64Array.from({ length: n }, () => next());
        const whole = createLineLevels(n) as LineLevels;
        extendLineLevels(whole, y, 0, 0, n);
        const chunked = createLineLevels(n) as LineLevels;
        for (let from = 0; from < n; from += 1000) {
            extendLineLevels(chunked, y, 0, from, Math.min(n, from + 1000));
        }
        const dripped = createLineLevels(n) as LineLevels;
        extendLineLevels(dripped, y, 0, 0, 5000);
        for (let from = 5000; from < n; from++) {
            // (the last point it had is written again, as an update does)
            extendLineLevels(dripped, y, 0, from - 1, from + 1);
        }
        expect(chunked.picks).toEqual(whole.picks);
        expect(dripped.picks).toEqual(whole.picks);
    });

    it("an append reads its tail, and writes a block or two a level", () => {
        const n = 100_000;
        const reads = { count: 0 };
        const y = new Proxy(new Float64Array(n), {
            get(target, key) {
                if (typeof key === "string" && /^\d+$/.test(key)) reads.count++;
                return Reflect.get(target, key, target);
            },
        });
        const levels = createLineLevels(n) as LineLevels;
        extendLineLevels(levels, y, 0, 0, 90_000);
        reads.count = 0;
        const changed = extendLineLevels(levels, y, 0, 90_000, 90_003);
        expect(changed.every(([from, to]) => to - from === 1)).toBe(true);
        // its block of the first level, then four blocks' picks a level
        expect(reads.count).toBeLessThanOrEqual(
            LEVEL_BASE + (levels.sizes.length - 1) * LEVEL_FACTOR * 2,
        );
    });

    it("never reads the head a stream dropped", () => {
        const next = seeded(7);
        const first = 5_000;
        const length = 20_000;
        // the window's values, from slot `first` on
        const y = Float64Array.from({ length: length - first }, () => next());
        const levels = createLineLevels(length) as LineLevels;
        // (as it was before the head moved: picks of slots that are gone)
        for (const picks of levels.picks) picks.fill(3);
        extendLineLevels(levels, y, first, first, length);
        expectExact(levels, y, first, length);
    });

    it("takes the coarsest level whose blocks are half a device pixel wide at most", () => {
        const levels = createLineLevels(1_000_000) as LineLevels;
        // a slot a pixel from the next: every segment
        expect(lineLevelAt(levels, 1)).toBe(-1);
        expect(lineLevelAt(levels, 0.5 / 16 + 1e-9)).toBe(-1);
        expect(lineLevelAt(levels, 0.5 / 16)).toBe(0);
        expect(lineLevelAt(levels, 0.5 / 64)).toBe(1);
        // a million slots on a thousand pixels: blocks of 256 (a quarter of a pixel)
        expect(lineLevelAt(levels, 0.001)).toBe(2);
        expect(lineLevelAt(levels, 0)).toBe(4);
    });
});

type Series = Partial<ChartDocument["series"][number]>;

function setup(
    y: Float64Array,
    series: Series = {},
    options: { x?: Float64Array; sorted?: boolean; maxLength?: number } = {},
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
    const n = y.length;
    data.set(
        "s",
        { x: options.x ?? Float64Array.from({ length: n }, (_, i) => i), y },
        options.sorted === false ? { sorted: false } : {},
    );
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({
        insets: { top: 0, bottom: 0, start: 0, end: 0 },
    });
    engine.adapter.attach(fakeElement());
    const gl = fakeGl();
    const host = fakeWebglHost({ "--charts-color": "red" }, gl.gl);
    const painter = createWebglPainter({
        engine,
        model,
        data,
        canvas: fakeWebglCanvas(),
        host: host.host,
    });
    // a series past one chunk arrives over the next frames
    while (painter.get("paint-stats").pending) host.frame();
    /** the last line draw: its instances, and the buffer and slot its first vertex is read at */
    const line = () => {
        const draw = gl.named("drawArraysInstanced").at(-1);
        const at = gl.calls.lastIndexOf(draw as (typeof gl.calls)[number]);
        const pointers = gl.calls
            .slice(0, at)
            .filter((call) => call.name === "vertexAttribPointer");
        const binds = gl.calls
            .slice(0, at)
            .filter((call) => call.name === "bindBuffer");
        return {
            instances: draw?.args[3] as number,
            // the four pointers of a segment's two ends: the first is its start's
            slot: (pointers.at(-4)?.args[5] as number) / 16,
            buffer: binds.at(-1)?.args[1],
        };
    };
    return { data, model, gl, painter, fake, host, line };
}

const wave = (n: number) =>
    Float64Array.from({ length: n }, (_, i) => Math.sin(i / 300) + (i % 7));

describe("the WebGL painter and a dense line", () => {
    it("draws 100 000 points on 1 000 pixels from a level: 16 slots a block, two vertices each", () => {
        const n = 100_000;
        const { gl, painter, line } = setup(wave(n));
        // the series' buffer, then its levels': an eighth of it, a quarter of that, ...
        const made = gl
            .named("bufferData")
            .map((call) => (call.args[1] as number) / 16);
        expect(made).toEqual([n, 12_500 + 3_126 + 782 + 196]);
        // a slot is a hundredth of a pixel from the next: blocks of 16 (0.16 px), not of 64
        const stats = painter.get("paint-stats");
        expect(stats.points).toBe(n);
        expect(stats.segments).toBe(12_500 - 1);
        expect(line().instances).toBe(12_500 - 1);
        expect(line().slot).toBe(0);
    });

    it("changes level with the zoom, down to every segment, and uploads nothing", () => {
        const n = 400_000;
        const { gl, model, painter, line } = setup(wave(n));
        // 0.0025 px a slot: blocks of 64 (0.16 px)
        expect(painter.get("paint-stats").segments).toBe(
            Math.ceil(n / 64) * 2 - 1,
        );
        const first = line();
        gl.clear();
        // a tenth of the data: 0.025 px a slot, blocks of 16, from the block the view starts in
        model.run("viewport.zoom", { axisId: "x", domain: [200_000, 240_000] });
        const zoomed = line();
        expect(zoomed.buffer).toBe(first.buffer);
        // (the view's slots and, each side, the few samples of 1 024 the painter's index adds)
        expect(zoomed.instances).toBeGreaterThan(40_000 / 8 - 2);
        expect(zoomed.instances).toBeLessThan((40_000 + 6 * 1024) / 8);
        expect(zoomed.slot).toBeGreaterThanOrEqual((200_000 - 3 * 1024) / 8);
        expect(zoomed.slot).toBeLessThanOrEqual(200_000 / 8);
        // a pan: the same level, other blocks
        model.run("viewport.zoom", { axisId: "x", domain: [300_000, 340_000] });
        expect(line().slot).toBeGreaterThan(zoomed.slot);
        // 500 slots on 1 000 pixels: every segment, from the series' own buffer
        model.run("viewport.zoom", { axisId: "x", domain: [300_000, 300_500] });
        const exact = line();
        expect(exact.buffer).not.toBe(first.buffer);
        expect(painter.get("paint-stats").segments).toBe(
            painter.get("paint-stats").points - 1,
        );
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(gl.named("bufferSubData")).toHaveLength(0);
    });

    it("draws a level straight between its vertices, a monotone curve too", () => {
        const { gl, painter } = setup(wave(50_000), { curve: "monotone" });
        expect(painter.get("paint-stats").segments).toBe(
            Math.ceil(50_000 / 16) * 2 - 1,
        );
        expect(gl.uniform("u_curve")).toEqual([0]);
        expect(gl.uniform("u_subs")).toEqual([1]);
    });

    it("draws every segment of a line that breaks in sight, and takes a level where it does not", () => {
        const n = 100_000;
        const y = wave(n);
        y[70_000] = Number.NaN;
        const { model, painter } = setup(y);
        expect(painter.get("paint-stats").segments).toBe(n - 1);
        model.run("viewport.zoom", { axisId: "x", domain: [0, 60_000] });
        const stats = painter.get("paint-stats");
        expect(stats.segments).toBeLessThan(stats.points / 4);
    });

    it("draws every segment of a line whose x turns back", () => {
        const n = 50_000;
        const x = Float64Array.from({ length: n }, (_, i) => i);
        x[40_000] = 10;
        const { painter } = setup(wave(n), {}, { x, sorted: false });
        expect(painter.get("paint-stats").segments).toBe(n - 1);
    });

    it("draws every segment where one wide step of x is in sight", () => {
        const n = 500_000;
        // a stretch without samples in the middle
        const x = Float64Array.from({ length: n }, (_, i) =>
            i < 250_000 ? i : i + 20_000,
        );
        const { model, painter } = setup(wave(n), {}, { x });
        expect(painter.get("paint-stats").segments).toBe(n - 1);
        model.run("viewport.zoom", { axisId: "x", domain: [0, 200_000] });
        expect(painter.get("paint-stats").segments).toBeLessThan(200_000 / 16);
    });

    it("an append writes its tail and a block a level, and the line still ends at the newest point's block", () => {
        const n = 40_000;
        const { data, gl, fake, painter } = setup(wave(n));
        const append = (at: number) => {
            data.append("s", {
                x: Float64Array.of(at),
                y: Float64Array.of(at % 5),
            });
            fake.frame();
        };
        // the first append makes room for as much again, levels and all
        append(n);
        gl.clear();
        append(n + 1);
        expect(gl.named("bufferData")).toHaveLength(0);
        const writes = gl
            .named("bufferSubData")
            .map((call) => (call.args[4] as number) / 4);
        // the tail (the last point it had and the new one), then two vertices a level
        expect(writes).toEqual([2, 2, 2, 2, 2]);
        expect(painter.get("paint-stats").tailSlots).toBe(2);
        // 80 002 slots of room: 0.025 px a slot over 40 002 points, blocks of 16
        expect(painter.get("paint-stats").segments).toBe(
            Math.ceil((n + 2) / 16) * 2 - 1,
        );
    });

    it("leaves out the block a sliding window's head left a part of", () => {
        const n = 40_000;
        const { data, fake, painter, line } = setup(
            wave(n),
            {},
            {
                maxLength: n,
            },
        );
        const append = (at: number, count: number) => {
            const x = Float64Array.from({ length: count }, (_, i) => at + i);
            data.append("s", { x, y: x.map((value) => value % 5) });
            fake.frame();
        };
        append(n, 1);
        // the window is now slots 23–40 022 of a buffer with room: the block of slots 16–31 is
        // not whole, so the line starts at the block of slot 32
        append(n + 1, 23);
        expect(painter.get("paint-stats").tailUploads).toBe(1);
        expect(line().slot).toBe(4);
        expect(painter.get("paint-stats").segments).toBe(
            (Math.ceil((n + 23) / 16) - 2) * 2 - 1,
        );
    });

    it("frees the levels' buffer with the series', and makes both again after a lost context", () => {
        const { gl, host, painter } = setup(wave(20_000));
        expect(gl.named("createBuffer")).toHaveLength(2);
        host.loseContext();
        host.restoreContext();
        expect(gl.named("createBuffer")).toHaveLength(4);
        gl.clear();
        painter.destroy();
        expect(gl.named("deleteBuffer")).toHaveLength(2);
    });
});
