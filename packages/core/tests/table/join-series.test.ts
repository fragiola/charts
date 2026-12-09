import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { joinSeries } from "../../src/table/join-series.ts";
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
