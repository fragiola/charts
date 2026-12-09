// The x order of a series that grows: a sorted series is its own order; an unsorted one's
// permutation takes the points appended in x order at its end, and is sorted again otherwise.
import { beforeEach, describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { streamWork } from "../../src/data/stream-work.ts";
import { seriesOrder } from "../../src/navigation/series-order.ts";

/** The order's indexes by rank, and what sorting the series from scratch gives. */
function ranks(data: ReturnType<typeof createChartData>, id: string) {
    const stored = data.get(id);
    if (!stored) throw new Error("no series");
    const order = seriesOrder(stored);
    const got = Array.from({ length: order.length }, (_, rank) =>
        order.indexAt(rank),
    );
    const expected = got
        .map((_, index) => index)
        .sort(
            (a, b) =>
                (stored.x[a] as number) - (stored.x[b] as number) || a - b,
        );
    got.forEach((index, rank) => {
        expect(order.rankOf(index)).toBe(rank);
    });
    return { got, expected, order };
}

beforeEach(() => {
    streamWork.read = 0;
    streamWork.written = 0;
});

describe("seriesOrder of a growing series", () => {
    it("extends an unsorted series' permutation for points appended in x order", () => {
        const data = createChartData();
        data.set("s", { x: [5, 1, 3], y: [0, 0, 0] }, { sorted: false });
        expect(ranks(data, "s").got).toEqual([1, 2, 0]);
        data.append("s", { x: [5, 8, 8, 9], y: [0, 0, 0, 0] });
        const first = ranks(data, "s");
        expect(first.got).toEqual(first.expected);
        expect(first.got).toEqual([1, 2, 0, 3, 4, 5, 6]);
        expect(first.order.rankAtX(8)).toBe(4);
        expect(first.order.rankAfterX(8)).toBe(6);
        // the last point moved by an update, still last in x order
        data.update("s", { x: 8.5 });
        data.append("s", { x: [10], y: [0] });
        const second = ranks(data, "s");
        expect(second.got).toEqual(second.expected);
    });

    it("sorts again when an appended or updated point belongs earlier, or the head was dropped", () => {
        const data = createChartData();
        data.set(
            "s",
            { x: [5, 1, 3], y: [0, 0, 0] },
            { sorted: false, maxLength: 6 },
        );
        ranks(data, "s");
        data.append("s", { x: [4], y: [0] });
        let order = ranks(data, "s");
        expect(order.got).toEqual(order.expected);
        expect(order.got).toEqual([1, 2, 3, 0]);
        data.update("s", { x: 0 });
        order = ranks(data, "s");
        expect(order.got).toEqual([3, 1, 2, 0]);
        data.append("s", { x: [9, 10, 11], y: [0, 0, 0] });
        order = ranks(data, "s");
        expect(order.got).toEqual(order.expected);
        expect(order.got.length).toBe(6);
    });

    it("reads only the appended points when it extends", () => {
        const workOf = (n: number) => {
            const data = createChartData();
            const x = new Float64Array(n).map((_, i) => (i * 7919) % n);
            data.set("s", { x, y: new Float64Array(n) }, { sorted: false });
            seriesOrder(data.get("s") as never);
            const more = new Float64Array(50).map((_, i) => n + i);
            // the first appended points sort the series again (its last point was not the last
            // in x order); the next ones move the permutation to arrays with room, once per
            // doubling
            for (const from of [0, 50, 100]) {
                data.append("s", {
                    x: more.map((value) => value + from),
                    y: new Float64Array(50),
                });
                seriesOrder(data.get("s") as never);
            }
            data.append("s", {
                x: more.map((value) => value + 150),
                y: new Float64Array(50),
            });
            streamWork.read = 0;
            streamWork.written = 0;
            const order = seriesOrder(data.get("s") as never);
            expect(order.indexAt(n + 199)).toBe(n + 199);
            return streamWork.read + streamWork.written;
        };
        const small = workOf(2000);
        expect(workOf(100_000)).toBe(small);
        expect(small).toBeLessThanOrEqual(50 * 4);
    });
});
