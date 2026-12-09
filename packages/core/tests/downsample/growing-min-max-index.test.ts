// The block index of a series that grows and loses its head: the decimation through it equals
// the full scan at every step, and an append reads only the blocks it completed.
import { beforeEach, describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { streamWork } from "../../src/data/stream-work.ts";
import { downsampleMinMax } from "../../src/downsample/downsample-min-max.ts";
import {
    createGrowingMinMaxIndex,
    createMinMaxIndex,
    MIN_MAX_BLOCK,
} from "../../src/downsample/min-max-index.ts";

function walk(length: number, from: number, seed: number) {
    let state = seed;
    let value = 0;
    const x = new Float64Array(length);
    const y = new Float64Array(length);
    for (let i = 0; i < length; i++) {
        state = (state * 16807) % 2147483647;
        value += state / 2147483647 - 0.5;
        x[i] = from + i;
        y[i] = value;
    }
    return { x, y };
}

beforeEach(() => {
    streamWork.read = 0;
    streamWork.written = 0;
});

describe("createGrowingMinMaxIndex", () => {
    it("gives the full scan's points as the series grows and drops its head", () => {
        const data = createChartData({ maxLength: 5000 });
        const growing = createGrowingMinMaxIndex();
        let at = 0;
        // appends of sizes that never line up with a block, past the window's length
        for (const count of [3000, 1, 63, 64, 65, 700, 1999, 130, 5000, 17]) {
            const more = walk(count, at, 3 + at);
            at += count;
            data.append("a", more);
            const stored = data.get("a");
            if (!stored) throw new Error("no series");
            const index = growing.of(stored.y, stored.first);
            expect(index).toBeDefined();
            expect(index?.shift).toBe(stored.first % MIN_MAX_BLOCK);
            const x0 = stored.x[0] as number;
            const x1 = stored.x[stored.length - 1] as number;
            for (const [from, to, buckets] of [
                [x0, x1, 8],
                [x0, x1, 3],
                [x0 + 100.5, x1 - 37.25, 5],
                [x0 - 50, x0 + (x1 - x0) / 2, 4],
            ] as const) {
                const options = { from, to, buckets };
                const withIndex = downsampleMinMax(stored, options, index);
                const scan = downsampleMinMax(stored, options);
                expect([...withIndex.x]).toEqual([...scan.x]);
                expect([...withIndex.y]).toEqual([...scan.y]);
            }
        }
    });

    it("reads only the blocks an append completed, whatever the series holds", () => {
        const workOf = (n: number) => {
            const data = createChartData();
            data.set("a", walk(n, 0, 5));
            const growing = createGrowingMinMaxIndex();
            const first = data.get("a");
            growing.of(first?.y as Float64Array, 0);
            data.append("a", walk(1000, n, 9));
            streamWork.read = 0;
            streamWork.written = 0;
            const stored = data.get("a");
            const index = growing.of(stored?.y as Float64Array, 0);
            expect(index?.low.length).toBe(
                Math.floor((n + 1000 - 1) / MIN_MAX_BLOCK),
            );
            return streamWork.read + streamWork.written;
        };
        const small = workOf(6400);
        expect(workOf(640_000)).toBe(small);
        // the appended points once, and the few after the last whole block
        expect(small).toBeLessThanOrEqual(1000 + 4 * MIN_MAX_BLOCK);
    });

    it("has no index while a gap is in the series, and one again when the gap left with the head", () => {
        const data = createChartData({ maxLength: 1000 });
        const growing = createGrowingMinMaxIndex();
        const first = walk(1000, 0, 1);
        first.y[700] = Number.NaN;
        data.set("a", first);
        const of = () => {
            const stored = data.get("a");
            return growing.of(stored?.y as Float64Array, stored?.first ?? 0);
        };
        expect(of()).toBeUndefined();
        data.append("a", walk(700, 1000, 2));
        expect(of()).toBeUndefined();
        data.append("a", walk(1, 1700, 3));
        expect(of()).toBeDefined();
        // a gap among the last points, before their block is whole
        data.append("a", { x: [1701], y: [null] });
        expect(of()).toBeUndefined();
    });

    it("does not count the last point's block as whole: update may still change it", () => {
        const data = createChartData();
        data.set("a", walk(MIN_MAX_BLOCK * 3, 0, 4));
        const growing = createGrowingMinMaxIndex();
        const stored = () => data.get("a")?.y as Float64Array;
        expect(growing.of(stored(), 0)?.low.length).toBe(2);
        data.update("a", { y: 1e9 });
        data.append("a", walk(1, MIN_MAX_BLOCK * 3, 5));
        const index = growing.of(stored(), 0);
        expect(index?.low.length).toBe(3);
        expect(index?.high[2]).toBe(MIN_MAX_BLOCK - 1);
    });

    it("is what createMinMaxIndex makes for a series as it is", () => {
        const series = walk(1000, 0, 6);
        const index = createMinMaxIndex(series);
        expect(index?.shift).toBe(0);
        expect(index?.block).toBe(MIN_MAX_BLOCK);
        expect(index?.low.length).toBe(Math.floor(999 / MIN_MAX_BLOCK));
        const y = series.y.slice();
        y[10] = Number.NaN;
        expect(createMinMaxIndex({ x: series.x, y })).toBeUndefined();
    });
});
