import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { appendJoin, joinSeries } from "../../src/table/join-series.ts";
import { storedColumn } from "../../src/table/stored-column.ts";

const f = (...values: number[]) => Float64Array.from(values);

/** A join's rows as `[key, ...indexes]`. */
function rows(join: ReturnType<typeof joinSeries>): number[][] {
    const out: number[][] = [];
    for (let row = 0; row < join.rowCount; row++) {
        out.push([
            join.keys[row] as number,
            ...join.indexes.subarray(
                row * join.columnCount,
                (row + 1) * join.columnCount,
            ),
        ]);
    }
    return out;
}

describe("joinSeries", () => {
    it("joins several series on x: a row per distinct x, -1 where a series has no point", () => {
        const join = joinSeries([
            { keys: f(1, 2, 4), length: 3 },
            { keys: f(2, 3, 4, 5), length: 4 },
        ]);
        expect(join.columnCount).toBe(2);
        expect(rows(join)).toEqual([
            [1, 0, -1],
            [2, 1, 0],
            [3, -1, 1],
            [4, 2, 2],
            [5, -1, 3],
        ]);
    });

    it("gives a row per duplicate x, the other series filling while they have points there", () => {
        const join = joinSeries([
            { keys: f(1, 1, 1, 2), length: 4 },
            { keys: f(1, 1, 2), length: 3 },
            { keys: f(2), length: 1 },
        ]);
        expect(rows(join)).toEqual([
            [1, 0, 0, -1],
            [1, 1, 1, -1],
            [1, 2, -1, -1],
            [2, 3, 2, 0],
        ]);
    });

    it("reads an unsorted series through its x order, and keeps the data's indexes", () => {
        const data = createChartData();
        data.set(
            "scatter",
            { x: f(5, 1, 3), y: f(50, 10, 30) },
            { sorted: false },
        );
        data.set("line", { x: f(1, 3, 5), y: f(1, 3, 5) });
        const scatter = data.get("scatter");
        const line = data.get("line");
        if (!scatter || !line) throw new Error("stored");
        const join = joinSeries([storedColumn(scatter), storedColumn(line)]);
        expect(rows(join)).toEqual([
            [1, 1, 0],
            [3, 2, 1],
            [5, 0, 2],
        ]);
        // the columns are the store's own arrays: nothing was copied
        expect(storedColumn(line).keys).toBe(line.x);
    });

    it("joins a column with no keys on its indexes (bars on their categories)", () => {
        const join = joinSeries([{ length: 3 }, { keys: f(0, 2), length: 2 }]);
        expect(rows(join)).toEqual([
            [0, 0, 0],
            [1, 1, -1],
            [2, 2, 1],
        ]);
    });

    it("puts a key that is not a number last, and is empty for no column or no point", () => {
        const join = joinSeries([{ keys: f(1, Number.NaN), length: 2 }]);
        // the row keeps the key it has: a point with no x is not a point at infinity
        expect(rows(join)).toEqual([
            [1, 0],
            [Number.NaN, 1],
        ]);
        const mixed = joinSeries([
            { keys: f(1, Number.POSITIVE_INFINITY), length: 2 },
            { keys: f(Number.NaN, Number.NaN), length: 2 },
        ]);
        expect(rows(mixed)).toEqual([
            [1, 0, -1],
            [Number.POSITIVE_INFINITY, 1, 0],
            [Number.NaN, -1, 1],
        ]);
        expect(joinSeries([]).rowCount).toBe(0);
        expect(joinSeries([{ keys: f(), length: 0 }]).rowCount).toBe(0);
    });

    it("joins three series of a million points sharing their x into a million rows", () => {
        const length = 1_000_000;
        const x = new Float64Array(length);
        for (let i = 0; i < length; i++) x[i] = i * 10;
        const column = { keys: x, length };
        const join = joinSeries([column, column, column]);
        expect(join.rowCount).toBe(length);
        expect(join.keys[length - 1]).toBe((length - 1) * 10);
        expect([...join.indexes.subarray((length - 1) * 3)]).toEqual([
            length - 1,
            length - 1,
            length - 1,
        ]);
    });
});

describe("appendJoin", () => {
    const same = (
        a: ReturnType<typeof joinSeries> | undefined,
        b: ReturnType<typeof joinSeries>,
    ) => {
        expect(a).toBeDefined();
        if (!a) return;
        expect(rows(a)).toEqual(rows(b));
    };

    it("extends a join with appended points as a new join would, in spare room", () => {
        const a = f(1, 2, 4, 6, 7, 7, 9);
        const b = f(2, 3, 6, 8, 9, 10);
        const at = (n: number, m: number) => [
            { keys: a.subarray(0, n), length: n },
            { keys: b.subarray(0, m), length: m },
        ];
        let join = joinSeries(at(3, 2));
        const steps: [number, number][] = [
            [4, 3],
            [6, 4],
            [6, 4],
            [7, 6],
        ];
        let from = [3, 2];
        const buffers = new Set<ArrayBufferLike>();
        for (const [n, m] of steps) {
            const next = appendJoin(join, at(n, m), from);
            same(next, joinSeries(at(n, m)));
            join = next as typeof join;
            buffers.add(join.keys.buffer);
            from = [n, m];
        }
        // the arrays doubled once, then took the next appends in their room
        expect(buffers.size).toBeLessThan(steps.length);
    });

    it("leaves to a new join what does not simply follow", () => {
        const join = joinSeries([{ keys: f(1, 2, 3), length: 3 }]);
        // a new key not past the last one
        expect(
            appendJoin(join, [{ keys: f(1, 2, 3, 3), length: 4 }], [3]),
        ).toBeUndefined();
        // a column joined through an order, or by index
        expect(
            appendJoin(
                join,
                [{ keys: f(1, 2, 3, 4), length: 4, indexAt: (rank) => rank }],
                [3],
            ),
        ).toBeUndefined();
        expect(appendJoin(join, [{ length: 4 }], [3])).toBeUndefined();
        // shorter than before, or other columns
        expect(
            appendJoin(join, [{ keys: f(1, 2), length: 2 }], [3]),
        ).toBeUndefined();
        expect(appendJoin(join, [], [])).toBeUndefined();
        // a point with no x is last: after it, join again
        const gap = appendJoin(
            join,
            [{ keys: f(1, 2, 3, Number.NaN), length: 4 }],
            [3],
        );
        expect(gap && Number.isNaN(gap.keys[3] as number)).toBe(true);
        expect(
            appendJoin(
                gap as typeof join,
                [{ keys: f(1, 2, 3, Number.NaN, 5), length: 5 }],
                [4],
            ),
        ).toBeUndefined();
        // nothing appended: the same join
        expect(appendJoin(join, [{ keys: f(1, 2, 3), length: 3 }], [3])).toBe(
            join,
        );
    });
});
