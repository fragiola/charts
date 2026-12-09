// The few-lines path every root shares (Epic #43): a source per input, the same one for the same
// content, the same store for other values of the same series.
import { describe, expect, it } from "vitest";
import { createDataTable } from "../../src/data/create-data-table.ts";
import { chartSource } from "../../src/defaults/chart-source.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";

const SERIES = [{ kind: "line", x: "month", y: "revenue" }] as const;
const rows = (scale: number) =>
    [1, 2, 3].map((month) => ({ month, revenue: month * scale }));

const input = (table = createDataTable(rows(10))) => ({
    table,
    series: SERIES,
    axes: undefined,
    timeZone: undefined,
    extents: undefined,
});

describe("chartSource", () => {
    it("infers a document and fills a store of its own the first time", () => {
        const source = chartSource.next(input(), undefined);
        expect(source.filled).toBe(true);
        expect(source.issues).toEqual([]);
        expect(source.document.series).toHaveLength(1);
        const id = source.document.series[0]?.id as string;
        expect([...(source.data.get(id)?.y ?? [])]).toEqual([10, 20, 30]);
    });

    it("is the same source for a table with the same values and the same spec", () => {
        const first = chartSource.next(input(), undefined);
        expect(chartSource.next(input(), first)).toBe(first);
    });

    it("keeps the store for other values of the same series, filled by commit", () => {
        const first = chartSource.next(input(), undefined);
        const model = createChartModel(first.document, { data: first.data });
        const next = chartSource.next(input(createDataTable(rows(100))), first);
        expect(next).not.toBe(first);
        expect(next.data).toBe(first.data);
        expect(next.filled).toBe(false);
        chartSource.commit(next, model);
        expect(next.filled).toBe(true);
        const id = next.document.series[0]?.id as string;
        expect([...(next.data.get(id)?.y ?? [])]).toEqual([100, 200, 300]);
    });

    it("draws nothing and says why for a field no row has", () => {
        const source = chartSource.next(
            {
                ...input(),
                series: [{ kind: "line", x: "month", y: "cost" }],
            },
            undefined,
        );
        expect(source.issues.length).toBeGreaterThan(0);
        expect(source.document.series).toEqual([]);
    });
});
