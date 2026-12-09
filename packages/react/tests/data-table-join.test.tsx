// `Chart.DataTable`'s join follows a stream by what it appended (decision 193): appends to its
// own series extend the join, and only a change it cannot prove to be appends joins it again.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    Chart,
    type ChartDataTableRow,
    createChartData,
} from "../src/index.ts";
import { fakeHost, LINES } from "./fixtures/chart.tsx";

const joins = vi.hoisted(() => ({ count: 0 }));
// the core's own module: the data table's rules (`chartDataTable`) call it there
vi.mock("../../core/src/table/join-series.ts", async (original) => {
    const actual =
        await original<typeof import("../../core/src/table/join-series.ts")>();
    return {
        ...actual,
        joinSeries: (...args: Parameters<typeof actual.joinSeries>) => {
            joins.count += 1;
            return actual.joinSeries(...args);
        },
    };
});

afterEach(cleanup);

const f = (...values: number[]) => Float64Array.from(values);
const cells = (row: ChartDataTableRow) => (
    <>
        <th scope="row">{row.key}</th>
        {row.cells.map((cell) => (
            <td key={cell.seriesId}>
                {cell.index === undefined ? "none" : cell.value}
            </td>
        ))}
    </>
);
const grid = (container: Element) =>
    [...container.querySelectorAll('[data-charts-part="data-table-row"]')].map(
        (row) => [...row.children].map((cell) => cell.textContent),
    );

describe("the data table's join", () => {
    it("is extended, not made again, when its own series are appended to", () => {
        const data = createChartData();
        data.set("a", { x: f(1, 2), y: f(10, 20) });
        data.set("b", { x: f(2, 3), y: f(-2, -3) });
        const { container } = render(
            <Chart.Root document={LINES} data={data} host={fakeHost()}>
                <Chart.DataTable rowHeight={20} overscan={20}>
                    {cells}
                </Chart.DataTable>
            </Chart.Root>,
        );
        const first = joins.count;
        act(() => {
            data.append("a", { x: [4, 5], y: [40, 50] });
        });
        act(() => {
            data.append("b", { x: [6], y: [-6] });
        });
        expect(joins.count).toBe(first);
        expect(grid(container)).toEqual([
            ["1", "10", "none"],
            ["2", "20", "-2"],
            ["3", "none", "-3"],
            ["4", "40", "none"],
            ["5", "50", "none"],
            ["6", "none", "-6"],
        ]);
        // any other change joins again
        act(() => {
            data.update("a", { x: 7, y: 70 });
        });
        expect(joins.count).toBe(first + 1);
        expect(grid(container).at(-1)).toEqual(["7", "70", "none"]);
    });
});
