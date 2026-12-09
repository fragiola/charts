// The append path of the data store: what it accepts and refuses, what a window drops, how the
// extent follows, and what it costs. The cost is counted in values read and written
// (`streamWork`), never timed: an append of k points costs in proportion to k, whatever the
// series holds.
import { beforeEach, describe, expect, it } from "vitest";
import {
    createChartData,
    type DataChange,
} from "../../src/data/create-chart-data.ts";
import { streamWork } from "../../src/data/stream-work.ts";

/** A seeded pseudo-random number in [0, 1). */
function random(seed: number) {
    let state = seed;
    return () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
}

/** The extent as one pass over the stored points gives it. */
function scanned(x: Float64Array, y: Float64Array) {
    let x0 = Number.POSITIVE_INFINITY;
    let x1 = Number.NEGATIVE_INFINITY;
    let y0 = Number.POSITIVE_INFINITY;
    let y1 = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < x.length; i++) {
        if (Number.isNaN(y[i] as number)) continue;
        x0 = Math.min(x0, x[i] as number);
        x1 = Math.max(x1, x[i] as number);
        y0 = Math.min(y0, y[i] as number);
        y1 = Math.max(y1, y[i] as number);
    }
    return x0 <= x1 ? { x: [x0, x1], y: [y0, y1] } : undefined;
}

const ramp = (length: number, from = 0) =>
    new Float64Array(length).map((_, i) => from + i);

beforeEach(() => {
    streamWork.read = 0;
    streamWork.written = 0;
});

describe("data.append", () => {
    it("adds points to the end, with a revision, a length and a wider extent", () => {
        const data = createChartData();
        data.set("a", { x: [0, 1, 2], y: [5, 6, 7] });
        data.set("b", { x: [0], y: [0] });
        const result = data.append("a", { x: [3, 4], y: [-1, 9] });
        expect(result).toEqual({
            ok: true,
            value: {
                seriesId: "a",
                revision: 2,
                appended: 2,
                dropped: 0,
                length: 5,
            },
        });
        const stored = data.get("a");
        expect([...(stored?.x ?? [])]).toEqual([0, 1, 2, 3, 4]);
        expect([...(stored?.y ?? [])]).toEqual([5, 6, 7, -1, 9]);
        expect(stored?.length).toBe(5);
        expect(stored?.extent).toEqual({ x: [0, 4], y: [-1, 9] });
        expect(stored?.first).toBe(0);
        // a revision per series: the count of its own changes
        expect(data.revision("a")).toBe(2);
        expect(data.revision("b")).toBe(1);
        expect(data.revision()).toBe(3);
    });

    it("takes dates, plain arrays and gaps, as set does", () => {
        const data = createChartData();
        data.append("a", {
            x: [new Date(1000), new Date(2000)],
            y: [1, null],
        });
        data.append("a", { x: new Float32Array([3000]), y: [undefined] });
        const stored = data.get("a");
        expect([...(stored?.x ?? [])]).toEqual([1000, 2000, 3000]);
        expect([...(stored?.y ?? [])]).toEqual([1, Number.NaN, Number.NaN]);
        expect(stored?.extent).toEqual({ x: [1000, 1000], y: [1, 1] });
    });

    it("creates a series that is not stored yet", () => {
        const data = createChartData();
        const result = data.append("new", { x: [1, 2], y: [3, 4] });
        expect(result).toMatchObject({
            ok: true,
            value: { appended: 2, dropped: 0, length: 2 },
        });
        expect(data.get("new")?.sorted).toBe(true);
    });

    it("refuses an x older than the last, with a result and its index, and appends nothing", () => {
        const data = createChartData();
        data.set("a", { x: [10, 20], y: [1, 2] });
        const before = data.get("a");
        const changes: DataChange[] = [];
        data.subscribe((_id, change) => changes.push(change));
        const older = data.append("a", { x: [19], y: [3] });
        expect(older).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/x/0" },
        });
        // out of order inside the appended points, after valid ones: none of them is kept
        const inside = data.append("a", { x: [30, 40, 35], y: [3, 4, 5] });
        expect(inside).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/x/2" },
        });
        expect(data.append("a", { x: [Number.NaN], y: [1] })).toMatchObject({
            ok: false,
            error: { code: "refused" },
        });
        expect(data.get("a")).toBe(before);
        expect(data.revision("a")).toBe(1);
        expect(changes).toEqual([]);
        // the same x as the last is not older
        expect(data.append("a", { x: [20], y: [3] }).ok).toBe(true);
    });

    it("refuses columns of different lengths, of the wrong type, or other fields than the series has", () => {
        const data = createChartData();
        data.set("a", { x: [0], y: [0], fields: { size: [1] } });
        expect(
            data.append("a", { x: [1, 2], y: [1], fields: { size: [1, 1] } }),
        ).toMatchObject({ ok: false, error: { path: "/y" } });
        expect(
            data.append("a", {
                x: ["later"] as unknown as number[],
                y: [1],
                fields: { size: [1] },
            }),
        ).toMatchObject({ ok: false, error: { path: "/x" } });
        expect(data.append("a", { x: [1], y: [1] })).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/fields/size" },
        });
        expect(
            data.append("a", {
                x: [1],
                y: [1],
                fields: { size: [1], other: [2] },
            }),
        ).toMatchObject({ ok: false, error: { path: "/fields/other" } });
        expect(data.get("a")?.length).toBe(1);
        expect(
            data.append("a", { x: [1], y: [1], fields: { size: [4] } }).ok,
        ).toBe(true);
        expect([...(data.get("a")?.fields?.size ?? [])]).toEqual([1, 4]);
    });

    it("accepts any x for a series that is not sorted", () => {
        const data = createChartData();
        data.set("s", { x: [5, 1], y: [0, 0] }, { sorted: false });
        expect(data.append("s", { x: [3, -2], y: [1, 2] }).ok).toBe(true);
        expect(data.get("s")?.extent).toEqual({ x: [-2, 5], y: [0, 2] });
    });

    it("never writes the arrays set was given, and leaves earlier snapshots as they were", () => {
        const data = createChartData();
        const x = new Float64Array([0, 1, 2]);
        const y = new Float64Array([3, 4, 5]);
        data.set("a", { x, y });
        const first = data.get("a");
        data.append("a", { x: [3], y: [6] });
        data.update("a", { y: 60 });
        const second = data.get("a");
        // enough appends to move the columns to larger arrays more than once
        for (let i = 4; i < 5000; i++) data.append("a", { x: [i], y: [i] });
        expect([...x]).toEqual([0, 1, 2]);
        expect([...y]).toEqual([3, 4, 5]);
        expect(first?.x).toBe(x);
        expect([...(second?.y ?? [])]).toEqual([3, 4, 5, 60]);
        expect(second?.length).toBe(4);
        expect(data.get("a")?.length).toBe(5000);
        // one lineage through appends and updates, a new one on set
        expect(data.get("a")?.lineage).toBe(first?.lineage);
        data.set("a", { x, y });
        expect(data.get("a")?.lineage).not.toBe(first?.lineage);
    });

    it("tells its listeners what changed", () => {
        const data = createChartData({ maxLength: 3 });
        const changes: [string, DataChange][] = [];
        data.subscribe((id, change) => changes.push([id, change]));
        data.set("a", { x: [0, 1], y: [0, 1] });
        data.append("a", { x: [2, 3], y: [2, 3] });
        data.update("a", { y: 9 });
        data.append("a", { x: [], y: [] });
        data.delete("a");
        expect(changes).toEqual([
            ["a", { kind: "set", appended: 0, dropped: 0 }],
            ["a", { kind: "append", appended: 2, dropped: 1 }],
            ["a", { kind: "update", appended: 0, dropped: 0 }],
            ["a", { kind: "delete", appended: 0, dropped: 0 }],
        ]);
    });
});

describe("a series with a maxLength", () => {
    it("drops its oldest points as newer ones arrive, and says how many", () => {
        const data = createChartData();
        data.set("a", { x: [0, 1, 2, 3], y: [9, 1, 2, 3] }, { maxLength: 4 });
        const result = data.append("a", { x: [4, 5], y: [4, 5] });
        expect(result).toMatchObject({
            ok: true,
            value: { appended: 2, dropped: 2, length: 4 },
        });
        const stored = data.get("a");
        expect([...(stored?.x ?? [])]).toEqual([2, 3, 4, 5]);
        expect(stored?.first).toBe(2);
        // the highest value left with the head
        expect(stored?.extent).toEqual({ x: [2, 5], y: [2, 5] });
        // more points at once than the series keeps: its last ones
        data.append("a", { x: ramp(10, 6), y: ramp(10, 100) });
        expect([...(data.get("a")?.x ?? [])]).toEqual([12, 13, 14, 15]);
        expect(data.get("a")?.first).toBe(12);
    });

    it("is the store's for every series, unless set says otherwise, and trims what set is given", () => {
        const data = createChartData({ maxLength: 2 });
        data.set("a", { x: [0, 1, 2], y: [0, 1, 2] });
        expect([...(data.get("a")?.x ?? [])]).toEqual([1, 2]);
        data.set("b", { x: [0, 1, 2], y: [0, 1, 2] }, { maxLength: 5 });
        data.append("b", { x: [3, 4, 5], y: [3, 4, 5] });
        expect(data.get("b")?.length).toBe(5);
        data.append("c", { x: [0, 1, 2], y: [0, 1, 2] });
        expect(data.get("c")?.length).toBe(2);
    });

    it("keeps the extent equal to a scan of what is left, through appends, drops, gaps and updates", () => {
        for (const sorted of [true, false]) {
            const next = random(sorted ? 7 : 8);
            const data = createChartData();
            data.set("a", { x: [0], y: [0] }, { sorted, maxLength: 50 });
            let time = 0;
            for (let step = 0; step < 400; step++) {
                if (next() < 0.25) {
                    const y = next() < 0.2 ? null : (next() - 0.5) * 100;
                    expect(data.update("a", { y }).ok).toBe(true);
                } else {
                    const count = 1 + Math.floor(next() * 9);
                    const x: number[] = [];
                    const y: (number | null)[] = [];
                    for (let i = 0; i < count; i++) {
                        time += 1;
                        x.push(sorted ? time : next() * 1000);
                        y.push(next() < 0.15 ? null : (next() - 0.5) * 100);
                    }
                    expect(data.append("a", { x, y }).ok).toBe(true);
                }
                const stored = data.get("a");
                expect(stored?.length).toBeLessThanOrEqual(50);
                expect(stored?.extent).toEqual(
                    scanned(
                        stored?.x as Float64Array,
                        stored?.y as Float64Array,
                    ),
                );
            }
        }
    });

    it("leaves a point with no x out of an unsorted series' extent, as set does, once the series lost a point", () => {
        // found in review: the sliding window took a missing x as a value and lost the extent
        const data = createChartData();
        const values = { x: [1, null, 3, 5], y: [1, 2, 3, 4] };
        data.set("a", values, { sorted: false });
        const whole = { x: [1, 5], y: [1, 4] };
        expect(data.get("a")?.extent).toEqual(whole);
        // an update starts the window: the same points, the same extent
        data.update("a", { y: 4 });
        expect(data.get("a")?.extent).toEqual(whole);
        // the last point loses its x: the others still have theirs
        data.update("a", { x: Number.NaN });
        expect(data.get("a")?.extent).toEqual({ x: [1, 3], y: [1, 4] });
        // a window that drops the first point keeps the missing x at its head
        data.set("b", values, { sorted: false, maxLength: 4 });
        data.append("b", { x: [7], y: [0] });
        expect([...(data.get("b")?.x ?? [])]).toEqual([Number.NaN, 3, 5, 7]);
        expect(data.get("b")?.extent).toEqual({ x: [3, 7], y: [0, 4] });
    });

    it("takes a maxLength that is not a count as one: whole, never negative, and no limit when it is not finite", () => {
        // found in review: 2.5 gave a series 2.5 points long, -1 and Infinity made append throw
        const points = { x: [0, 1, 2], y: [0, 1, 2] };
        const more = { x: [3, 4], y: [3, 4] };
        const kept = (maxLength: number) => {
            const data = createChartData({ maxLength });
            expect(data.set("a", points).ok).toBe(true);
            expect(data.append("a", more).ok).toBe(true);
            return [...(data.get("a")?.x ?? [])];
        };
        expect(kept(2.5)).toEqual([3, 4]);
        expect(kept(-1)).toEqual([]);
        expect(kept(Number.POSITIVE_INFINITY)).toEqual([0, 1, 2, 3, 4]);
        expect(kept(Number.NaN)).toEqual([0, 1, 2, 3, 4]);
        const data = createChartData();
        data.set("a", points, { maxLength: 3.9 });
        expect(data.append("a", more)).toMatchObject({
            ok: true,
            value: { dropped: 2, length: 3 },
        });
    });
});

describe("data.update", () => {
    it("replaces values of the last point, and the extent follows", () => {
        const data = createChartData();
        data.set("a", {
            x: [0, 1, 2],
            y: [1, 2, 50],
            fields: { volume: [1, 1, 1] },
        });
        const result = data.update("a", { y: 3, fields: { volume: 7 } });
        expect(result).toEqual({
            ok: true,
            value: { seriesId: "a", revision: 2 },
        });
        const stored = data.get("a");
        expect([...(stored?.y ?? [])]).toEqual([1, 2, 3]);
        expect([...(stored?.fields?.volume ?? [])]).toEqual([1, 1, 7]);
        // the replaced value was the highest
        expect(stored?.extent).toEqual({ x: [0, 2], y: [1, 3] });
        data.update("a", { x: new Date(5), y: null });
        expect(data.get("a")?.extent).toEqual({ x: [0, 1], y: [1, 2] });
        expect(data.get("a")?.x[2]).toBe(5);
    });

    it("refuses an x older than the point before, an unknown series, an empty one and an unknown field", () => {
        const data = createChartData();
        data.set("a", { x: [0, 10, 20], y: [1, 2, 3] });
        data.set("empty", { x: [], y: [] });
        expect(data.update("a", { x: 9 })).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/x" },
        });
        expect(data.update("a", { x: 10 }).ok).toBe(true);
        expect(data.update("none", { y: 1 })).toMatchObject({
            ok: false,
            error: { code: "not_found" },
        });
        expect(data.update("empty", { y: 1 })).toMatchObject({
            ok: false,
            error: { code: "not_found" },
        });
        expect(data.update("a", { fields: { size: 1 } })).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/fields/size" },
        });
    });
});

describe("the cost of an append, in values read and written", () => {
    /** The work of appending `k` points to a series of `n`, once its columns have room. */
    const workOf = (n: number, k: number, maxLength?: number) => {
        const data = createChartData();
        data.set(
            "a",
            { x: ramp(n), y: ramp(n) },
            maxLength !== undefined ? { maxLength } : {},
        );
        let at = n;
        const append = () => {
            data.append("a", { x: ramp(k, at), y: ramp(k, at) });
            at += k;
        };
        // the first append moves the series to arrays with room (once per doubling); a window's
        // first drop makes its sliding extent (once per series)
        append();
        streamWork.read = 0;
        streamWork.written = 0;
        append();
        return streamWork.read + streamWork.written;
    };

    it("is the same for a series of ten thousand points and one of a million", () => {
        const small = workOf(10_000, 100);
        const large = workOf(1_000_000, 100);
        expect(large).toBe(small);
        // per point: the order check, each column read and written, the extent
        expect(small).toBeLessThanOrEqual(100 * 10);
        expect(workOf(1_000_000, 1000)).toBeLessThanOrEqual(1000 * 10);
    });

    it("stays so when each append drops as many points from the head, the lowest among them", () => {
        // an ascending series: every drop takes the extent's low end with it
        const small = workOf(10_000, 100, 10_000);
        const large = workOf(1_000_000, 100, 1_000_000);
        expect(large).toBe(small);
        expect(small).toBeLessThanOrEqual(100 * 16);
    });

    it("is amortised: growing a series a point at a time copies each value a bounded number of times", () => {
        const data = createChartData();
        const total = 200_000;
        for (let i = 0; i < total; i++) data.append("a", { x: [i], y: [i] });
        expect(data.get("a")?.length).toBe(total);
        // doubling: under two more writes per value and column than writing it once
        expect(streamWork.written).toBeLessThanOrEqual(total * 2 * 3);
        expect(streamWork.read).toBeLessThanOrEqual(total * 12);
    });

    it("is amortised for a window too: the columns move once per window's worth of appends", () => {
        const data = createChartData({ maxLength: 10_000 });
        data.set("a", { x: ramp(10_000), y: ramp(10_000) });
        streamWork.read = 0;
        streamWork.written = 0;
        const appended = 200_000;
        for (let i = 0; i < appended; i += 100) {
            data.append("a", { x: ramp(100, 10_000 + i), y: ramp(100, i) });
        }
        expect(data.get("a")?.length).toBe(10_000);
        expect(data.get("a")?.first).toBe(appended);
        expect(streamWork.read + streamWork.written).toBeLessThanOrEqual(
            appended * 24,
        );
    });
});
