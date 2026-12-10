// `Chart.DataTable` in Svelte, as packages/react's data-table and data-table-join tests and
// packages/vue's tests/data-table.test.ts check it (decisions 193, 196, 198): several series
// joined on x, sortable columns with `aria-sort`, virtualised rows with the real count and
// places, the app's caption, header and cells, the default structure with the root's `format`,
// and a join extended by appends.
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it, vi } from "vitest";
import { chartFormat } from "../src/format.js";
import {
    type ChartContextValue,
    type ChartData,
    type ChartDocument,
    type ChartTableSort,
    createChartData,
    type SeriesSpec,
} from "../src/index.js";
import { BARS, createData, LINES } from "./fixtures/chart.js";
import DataTableChart from "./fixtures/data-table-chart.svelte";
import DataTableWiring from "./fixtures/data-table-wiring.svelte";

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

/** The next task: what a press renders must be in the page by then, not only after a tick. */
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

const f = (...values: number[]) => Float64Array.from(values);
const all = (container: Element, name: string) => [
    ...container.querySelectorAll<HTMLElement>(`[data-charts-part="${name}"]`),
];
const texts = (container: Element, name: string) =>
    all(container, name).map((element) => element.textContent);
/** The rendered rows as their cells' text. */
const grid = (container: Element) =>
    all(container, "data-table-row").map((row) =>
        [...row.children].map((cell) => cell.textContent),
    );

/** Two short series with one shared x, a duplicate x and a gap. */
function joinData(): ChartData {
    const data = createChartData();
    data.set("a", { x: f(1, 2, 2, 4), y: f(10, 20, 21, 40) });
    data.set("b", { x: f(2, 3, 4), y: f(-2, Number.NaN, -4) });
    return data;
}

/** A table of DataTableChart, in a chart over LINES and `joinData()` unless given. */
function draw(props: Record<string, unknown> = {}) {
    let chart: ChartContextValue | undefined;
    const result = render(DataTableChart, {
        document: LINES,
        data: joinData(),
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    } as never);
    return { ...result, chart: () => chart as ChartContextValue };
}

async function scrollTo(scroller: HTMLElement, top: number, height: number) {
    Object.defineProperty(scroller, "clientHeight", {
        value: height,
        configurable: true,
    });
    scroller.scrollTop = top;
    scroller.dispatchEvent(new Event("scroll"));
    await tick();
}

describe("Chart.DataTable: several series in one table", () => {
    it("joins the document's series on x: a row per x, a row per duplicate, a cell with no point", () => {
        const { container } = draw();
        expect(grid(container)).toEqual([
            ["1", "10", "none"],
            ["2", "20", "-2"],
            ["2", "21", "none"],
            ["3", "none", "NaN"],
            ["4", "40", "-4"],
        ]);
        // five rows and the default header's
        expect(
            container.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("6");
        expect(
            all(container, "data-table-row").map((row) =>
                row.getAttribute("aria-rowindex"),
            ),
        ).toEqual(["2", "3", "4", "5", "6"]);
    });

    it("takes the series to show, in the order given, and follows the data", async () => {
        const data = joinData();
        const { container } = draw({ data, table: { seriesIds: ["b"] } });
        expect(grid(container)).toEqual([
            ["2", "-2"],
            ["3", "NaN"],
            ["4", "-4"],
        ]);
        data.append("b", { x: [5], y: [-5] });
        await tick();
        expect(grid(container).at(-1)).toEqual(["5", "-5"]);
        expect(
            container.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("5");
    });

    it("extends its rows as a stream appends, and joins again on any other change", async () => {
        const data = joinData();
        const { container } = draw({ data, table: { overscan: 20 } });
        const first = joins.count;
        data.append("a", { x: [5, 6], y: [50, 60] });
        await tick();
        data.append("b", { x: [6, 7], y: [-6, -7] });
        await tick();
        // an append at a key the table has already (b's 6, then a's 7) joins into its row
        data.append("a", { x: [7], y: [70] });
        await tick();
        expect(grid(container)).toEqual([
            ["1", "10", "none"],
            ["2", "20", "-2"],
            ["2", "21", "none"],
            ["3", "none", "NaN"],
            ["4", "40", "-4"],
            ["5", "50", "none"],
            ["6", "60", "-6"],
            ["7", "70", "-7"],
        ]);
        // b's appends at keys the join had (6) are no plain extension; a's are
        expect(joins.count).toBeLessThan(first + 3);
        // the last point moved: the table follows its new place
        const before = joins.count;
        data.update("a", { x: 8, y: 80 });
        await tick();
        expect(joins.count).toBe(before + 1);
        expect(grid(container).slice(-2)).toEqual([
            ["7", "none", "-7"],
            ["8", "80", "none"],
        ]);
        data.append("b", { x: [9], y: [-9] });
        await tick();
        expect(grid(container).at(-1)).toEqual(["9", "none", "-9"]);
        expect(
            container.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("11");
    });

    it("extends the join, not making it again, when its own series are appended to", async () => {
        const data = createChartData();
        data.set("a", { x: f(1, 2), y: f(10, 20) });
        data.set("b", { x: f(2, 3), y: f(-2, -3) });
        const { container } = draw({ data, table: { overscan: 20 } });
        const first = joins.count;
        data.append("a", { x: [4, 5], y: [40, 50] });
        await tick();
        data.append("b", { x: [6], y: [-6] });
        await tick();
        expect(joins.count).toBe(first);
        expect(grid(container)).toEqual([
            ["1", "10", "none"],
            ["2", "20", "-2"],
            ["3", "none", "-3"],
            ["4", "40", "none"],
            ["5", "50", "none"],
            ["6", "none", "-6"],
        ]);
        data.update("a", { x: 7, y: 70 });
        await tick();
        expect(joins.count).toBe(first + 1);
        expect(grid(container).at(-1)).toEqual(["7", "70", "none"]);
    });

    it("reads a store beside the chart through `data`, and throws with neither", () => {
        const { container } = draw({
            root: null,
            table: { seriesIds: ["a", "b"] },
        });
        expect(grid(container)[1]).toEqual(["2", "20", "-2"]);
        // beside a chart there are no names for a default header: none is rendered
        expect(all(container, "data-table-head")).toHaveLength(0);
        expect(
            container.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("5");
        expect(() => draw({ root: null, data: undefined })).toThrow(
            /inside <Chart.Root> or get `data`/,
        );
    });

    it("joins bars on their categories, and reads a horizontal bar's values from its x", () => {
        const data = createData();
        const format = chartFormat({ locale: "en-US" });
        const bars = draw({
            document: BARS,
            data,
            root: { format },
            cells: false,
        });
        expect(grid(bars.container)).toEqual([
            ["jan", "3", "1"],
            ["feb", "5", "4"],
            ["mar", "2", "6"],
        ]);
        const horizontal: ChartDocument = {
            version: 1,
            axes: [
                {
                    id: "month",
                    dimension: "y",
                    scale: "band",
                    categories: ["jan", "feb", "mar"],
                },
                { id: "amount", dimension: "x", scale: "linear" },
            ],
            series: [
                { id: "h", kind: "bar", xAxisId: "amount", yAxisId: "month" },
            ],
        };
        data.set("h", { x: f(3, 5, 2), y: f(0, 1, 2) }, { sorted: false });
        bars.unmount();
        const { container } = draw({
            document: horizontal,
            data,
            root: { format },
            cells: false,
        });
        expect(grid(container)).toEqual([
            ["jan", "3"],
            ["feb", "5"],
            ["mar", "2"],
        ]);
        expect(texts(container, "data-table-sort")).toEqual(["month", "h"]);
    });
});

describe("Chart.DataTable: a reversed axis", () => {
    it("lists the rows as the chart shows them: descending on a reversed axis, until a sort is chosen", async () => {
        const data = createChartData();
        data.set("h", { x: f(3, 5, 2), y: f(0, 1, 2) }, { sorted: false });
        const chart = (reversed: boolean): ChartDocument => ({
            version: 1,
            axes: [
                {
                    id: "month",
                    dimension: "y",
                    scale: "band",
                    categories: ["jan", "feb", "mar"],
                    ...(reversed ? { reversed } : {}),
                },
                { id: "amount", dimension: "x", scale: "linear" },
            ],
            series: [
                { id: "h", kind: "bar", xAxisId: "amount", yAxisId: "month" },
            ],
        });
        const format = chartFormat({ locale: "en-US" });
        const table = (reversed: boolean) =>
            draw({
                document: chart(reversed),
                data,
                root: { format },
                cells: false,
            }).container;
        // top-down, as a band y axis reads by default
        expect(grid(table(false)).map((row) => row[0])).toEqual([
            "jan",
            "feb",
            "mar",
        ]);
        document.body.innerHTML = "";
        // bottom-up on screen: the first row is the top bar, the last category
        const reversed = table(true);
        expect(grid(reversed).map((row) => row[0])).toEqual([
            "mar",
            "feb",
            "jan",
        ]);
        expect(
            all(reversed, "data-table-header")[0]?.getAttribute("aria-sort"),
        ).toBe("descending");
        // a sort chosen wins
        (all(reversed, "data-table-sort")[0] as HTMLElement).click();
        await tick();
        expect(grid(reversed).map((row) => row[0])).toEqual([
            "jan",
            "feb",
            "mar",
        ]);
    });
});

describe("Chart.DataTable: sorting", () => {
    const sorts = (container: Element) =>
        all(container, "data-table-header").map((header) =>
            header.getAttribute("aria-sort"),
        );
    const press = async (container: Element, index: number) => {
        (all(container, "data-table-sort")[index] as HTMLElement).click();
        await tick();
    };

    it("starts by x ascending: the x header says so, a series' header says nothing", () => {
        const { container } = draw({ header: "sortable" });
        expect(sorts(container)).toEqual(["ascending", null, null]);
        const headers = all(container, "data-table-header");
        expect(headers.map((header) => header.tagName)).toEqual([
            "TH",
            "TH",
            "TH",
        ]);
        expect(headers.map((header) => header.getAttribute("scope"))).toEqual([
            "col",
            "col",
            "col",
        ]);
        expect(headers[0]?.getAttribute("data-sorted")).toBe("ascending");
        expect(headers[1]?.getAttribute("data-series-id")).toBe("a");
        expect(headers[1]?.getAttribute("data-series-index")).toBe("1");
        expect(headers[2]?.getAttribute("data-series-index")).toBe("2");
        const buttons = all(container, "data-table-sort");
        expect(buttons.map((button) => button.tagName)).toEqual([
            "BUTTON",
            "BUTTON",
        ]);
        expect(buttons[0]?.getAttribute("type")).toBe("button");
    });

    it("a sort button sorts by its column, ascending then descending; rows with no point stay last", async () => {
        const changes: ChartTableSort[] = [];
        const { container } = draw({
            header: "sortable",
            table: {
                onsortchange: (sort: ChartTableSort) => changes.push(sort),
            },
        });
        await press(container, 1);
        expect(sorts(container)).toEqual([null, "ascending", null]);
        expect(grid(container).map((row) => row[1])).toEqual([
            "10",
            "20",
            "21",
            "40",
            "none",
        ]);
        expect(
            all(container, "data-table-sort")[1]?.getAttribute("data-sorted"),
        ).toBe("ascending");
        await press(container, 1);
        expect(sorts(container)).toEqual([null, "descending", null]);
        expect(grid(container).map((row) => row[1])).toEqual([
            "40",
            "21",
            "20",
            "10",
            "none",
        ]);
        // the rows keep their real places: the index is the place in the sorted table
        expect(
            all(container, "data-table-row").map((row) =>
                row.getAttribute("aria-rowindex"),
            ),
        ).toEqual(["2", "3", "4", "5", "6"]);
        await press(container, 0);
        await press(container, 0);
        expect(sorts(container)).toEqual(["descending", null, null]);
        expect(grid(container).map((row) => row[0])).toEqual([
            "4",
            "3",
            "2",
            "2",
            "1",
        ]);
        expect(changes).toEqual([
            { seriesId: "a", direction: "ascending" },
            { seriesId: "a", direction: "descending" },
            { direction: "ascending" },
            { direction: "descending" },
        ]);
    });

    it("renders its own sort before the next task, inside a chart and beside one", async () => {
        for (const root of [{}, null]) {
            const { container, unmount } = draw({
                root,
                header: "sortable",
                table: { seriesIds: ["a", "b"] },
            });
            (all(container, "data-table-sort")[1] as HTMLElement).click();
            await nextTask();
            expect(sorts(container)).toEqual([null, "ascending", null]);
            expect(
                all(container, "data-table-sort")[1]?.getAttribute(
                    "data-sorted",
                ),
            ).toBe("ascending");
            expect(grid(container).map((row) => row[1])).toEqual([
                "10",
                "20",
                "21",
                "40",
                "none",
            ]);
            unmount();
        }
    });

    it("starts from `defaultSort`, and follows `bind:sort` and the app's `sort`", async () => {
        const initial = draw({
            header: "sortable",
            table: { defaultSort: { seriesId: "b", direction: "ascending" } },
        });
        expect(sorts(initial.container)).toEqual([null, null, "ascending"]);
        expect(grid(initial.container).map((row) => row[2])).toEqual([
            "-4",
            "-2",
            // the rows with no point of the series and its gap: last, in x order
            "none",
            "none",
            "NaN",
        ]);
        initial.unmount();

        // bound: a press is written back to the app's value, and mounting writes nothing
        const changes: ChartTableSort[] = [];
        const written: (ChartTableSort | undefined)[] = [];
        const bound = draw({
            header: "sortable",
            bound: true,
            onbound: (sort: ChartTableSort | undefined) => written.push(sort),
            table: {
                sort: { seriesId: "a", direction: "descending" },
                onsortchange: (next: ChartTableSort) => changes.push(next),
            },
        });
        await tick();
        expect(sorts(bound.container)).toEqual([null, "descending", null]);
        expect(changes).toEqual([]);
        expect(written).toEqual([{ seriesId: "a", direction: "descending" }]);
        await press(bound.container, 0);
        expect(changes).toEqual([{ direction: "ascending" }]);
        expect(written.at(-1)).toEqual({ direction: "ascending" });
        expect(sorts(bound.container)).toEqual(["ascending", null, null]);
        bound.unmount();

        // given: the app's next value wins
        const given = draw({
            header: "sortable",
            table: { sort: { seriesId: "a", direction: "descending" } },
        });
        expect(sorts(given.container)).toEqual([null, "descending", null]);
        await given.rerender({
            table: { sort: { direction: "descending" } },
        });
        expect(sorts(given.container)).toEqual(["descending", null, null]);
        expect(grid(given.container)[0]?.[0]).toBe("4");
    });

    it("ignores a sort by a series that is not a column: by x in its direction, and says so", () => {
        const changes: ChartTableSort[] = [];
        const states: ChartTableSort[] = [];
        const { container } = draw({
            states,
            table: {
                seriesIds: ["a"],
                sort: { seriesId: "b", direction: "descending" },
                onsortchange: (sort: ChartTableSort) => changes.push(sort),
            },
        });
        expect(sorts(container)).toEqual(["descending", null]);
        expect(grid(container).map((row) => row[0])).toEqual([
            "4",
            "2",
            "2",
            "1",
        ]);
        expect(states.at(-1)).toEqual({ direction: "descending" });
        expect(changes).toEqual([]);
    });

    it("a header or a sort button outside its table is a wiring mistake", () => {
        const data = joinData();
        expect(() =>
            render(DataTableWiring, { which: "header", data }),
        ).toThrow(/inside the `header` of <Chart.DataTable>/);
        expect(() => render(DataTableWiring, { which: "sort", data })).toThrow(
            /inside <Chart.DataTableHeader>/,
        );
    });
});

describe("Chart.DataTable: virtualised rows", () => {
    const thousand = (overscan: number) =>
        draw({
            data: createData(),
            header: "plain",
            table: { seriesIds: ["a"], overscan },
        }).container;

    it("renders the rows in view only, with the real count and places", async () => {
        const container = thousand(2);
        const scroller = all(container, "data-table")[0] as HTMLDivElement;
        expect(scroller.style.overflow).toBe("auto");
        expect(
            container.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("1001");
        // jsdom has no layout: a zero-height view reaches no row, and renders the overscan
        const rows = all(container, "data-table-row");
        expect(rows.length).toBe(2);
        expect(rows[0]?.getAttribute("aria-rowindex")).toBe("2");

        await scrollTo(scroller, 2000, 100);
        const after = all(container, "data-table-row");
        expect(after[0]?.getAttribute("data-row")).toBe("98");
        expect(after[0]?.getAttribute("aria-rowindex")).toBe("100");
        // rows 100 to 104 fill the view exactly: no row past it
        expect(after.length).toBe(2 + 5 + 2);
        const spacers = all(container, "data-table-spacer");
        expect(spacers[0]?.style.height).toBe("1960px");
        expect(spacers[1]?.style.height).toBe(`${(1000 - 107) * 20}px`);
        expect(
            spacers.map((spacer) => spacer.getAttribute("aria-hidden")),
        ).toEqual(["true", "true"]);
    });

    it("leaves no blank strip under a header that scrolls away, with no overscan", async () => {
        // a caption and a header 40 px tall above the rows, scrolling with them (not sticky)
        const scrolled = { top: 0 };
        vi.spyOn(
            HTMLElement.prototype,
            "getBoundingClientRect",
        ).mockImplementation(function (this: HTMLElement) {
            const spacer =
                this.getAttribute("data-charts-part") === "data-table-spacer" &&
                this.previousElementSibling === null;
            const top = spacer ? 40 - scrolled.top : 0;
            return { top, left: 0, width: 0, height: 0 } as DOMRect;
        });
        const container = thousand(0);
        const scroller = all(container, "data-table")[0] as HTMLDivElement;
        scrolled.top = 100;
        await scrollTo(scroller, 100, 100);
        // the view shows content 100 to 200: rows start at 40, so rows 3 to 7 are in it
        expect(
            all(container, "data-table-row").map((row) =>
                row.getAttribute("data-row"),
            ),
        ).toEqual(["3", "4", "5", "6", "7"]);
        expect(all(container, "data-table-spacer")[0]?.style.height).toBe(
            "60px",
        );
    });

    it("a million rows of three series: a few dozen in the DOM, each with its real index", async () => {
        const length = 1_000_000;
        const x = new Float64Array(length);
        const y = new Float64Array(length);
        for (let i = 0; i < length; i++) {
            x[i] = i * 1000;
            y[i] = i % 97;
        }
        const data = createChartData();
        for (const id of ["a", "b", "c"]) data.set(id, { x, y });
        const { container } = draw({
            root: null,
            data,
            header: "plain",
            table: { seriesIds: ["a", "b", "c"], rowHeight: 24 },
        });
        const scroller = all(container, "data-table")[0] as HTMLDivElement;
        expect(
            container.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("1000001");
        const height = () =>
            all(container, "data-table-spacer").reduce(
                (sum, spacer) => sum + Number.parseFloat(spacer.style.height),
                all(container, "data-table-row").length * 24,
            );
        // (jsdom keeps six digits of a length: the sum is exact in a browser, and in the core's test)
        expect(Math.abs(height() - 15_000_000)).toBeLessThan(200);

        await scrollTo(scroller, 7_500_000 - 120, 240);
        const middle = all(container, "data-table-row");
        expect(middle.length).toBeLessThan(40);
        const first = Number(middle[0]?.getAttribute("data-row"));
        expect(first).toBeGreaterThan(499_000);
        expect(first).toBeLessThan(501_000);
        expect(middle[0]?.getAttribute("aria-rowindex")).toBe(
            String(first + 2),
        );
        expect(middle[0]?.children[0]?.textContent).toBe(String(first * 1000));
        expect(middle[0]?.children).toHaveLength(4);

        await scrollTo(scroller, 15_000_000 - 240, 240);
        const last = all(container, "data-table-row").at(-1);
        expect(last?.getAttribute("aria-rowindex")).toBe("1000001");
        expect(last?.children[0]?.textContent).toBe("999999000");
        expect(all(container, "data-table-row").length).toBeLessThan(40);
    });
});

describe("Chart.DataTable: caption, default structure and the contract", () => {
    it("the caption names the table and the scrolling region, which the keyboard reaches", () => {
        for (const props of [
            { table: { caption: "Every point" } },
            { captionSnippet: true },
        ]) {
            const { container, unmount } = draw(props);
            const scroller = all(container, "data-table")[0] as HTMLDivElement;
            const caption = container.querySelector("caption");
            expect(caption?.textContent).toBe("Every point");
            expect(caption?.getAttribute("data-charts-part")).toBe(
                "data-table-caption",
            );
            expect(caption?.parentElement?.tagName).toBe("TABLE");
            expect(scroller.getAttribute("role")).toBe("region");
            expect(scroller.getAttribute("aria-labelledby")).toBe(caption?.id);
            expect(caption?.id).not.toBe("");
            expect(scroller.tabIndex).toBe(0);
            unmount();
        }
    });

    it("without a caption the region has no role, and the app's own attributes win", () => {
        const { container } = draw({
            root: null,
            table: {
                seriesIds: ["a"],
                tabindex: -1,
                "aria-label": "Points",
                role: "group",
            },
        });
        const scroller = all(container, "data-table")[0] as HTMLDivElement;
        expect(container.querySelector("caption")).toBeNull();
        expect(scroller.getAttribute("role")).toBe("group");
        expect(scroller.getAttribute("aria-labelledby")).toBeNull();
        expect(scroller.tabIndex).toBe(-1);
    });

    it("`header={null}` is no header row", () => {
        const { container } = draw({ header: "none" });
        expect(all(container, "data-table-head")).toHaveLength(0);
        expect(
            container.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("5");
    });

    it("with no snippet it draws headers and cells with no word of the library's", () => {
        const { container } = draw({ cells: false });
        // the names are the app's own ids: the x axis' and the series'
        expect(texts(container, "data-table-sort")).toEqual(["x", "a", "b"]);
        // no format: the main entry formats nothing, so the cells hold no text
        expect(grid(container)[0]).toEqual(["", "", ""]);
        const row = all(container, "data-table-row")[1] as HTMLElement;
        expect(row.children[0]?.tagName).toBe("TH");
        expect(row.children[0]?.getAttribute("scope")).toBe("row");
        const cell = row.children[1] as HTMLElement;
        expect(cell.getAttribute("data-charts-part")).toBe("data-table-cell");
        expect(cell.getAttribute("data-series-id")).toBe("a");
        expect(cell.getAttribute("data-series-index")).toBe("1");
        expect(cell.getAttribute("data-index")).toBe("1");
        // a cell with no point says so as data
        const empty = all(container, "data-table-row")[0]?.children[2];
        expect(empty?.getAttribute("data-empty")).toBe("");
        expect(empty?.hasAttribute("data-index")).toBe(false);
        expect(container.querySelectorAll("[class]")).toHaveLength(0);
    });

    it("from rows, the default x header is the app's x field, never the generated axis id", async () => {
        const rows = [
            { month: "Jan", revenue: 12, cost: 8 },
            { month: "Feb", revenue: 18, cost: 9 },
        ];
        const series: SeriesSpec[] = [
            { kind: "line", x: "month", y: "revenue" },
            { kind: "line", x: "month", y: "cost" },
        ];
        const { container, rerender } = draw({
            document: undefined,
            data: undefined,
            cells: false,
            root: { rows, series },
        });
        expect(texts(container, "data-table-sort")).toEqual([
            "month",
            "revenue",
            "cost",
        ]);
        // the axis the column is joined on is still said as data
        expect(
            all(container, "data-table-header")[0]?.getAttribute(
                "data-axis-id",
            ),
        ).toBe("x");
        // horizontal bars sit on their y field's categories: that is the table's first column
        await rerender({
            root: { rows, series: [{ kind: "bar", x: "revenue", y: "month" }] },
        });
        expect(texts(container, "data-table-sort")).toEqual([
            "month",
            "revenue",
        ]);
    });

    it("from a document, the default x header is the axis id the app gave, never a made-up one", async () => {
        // a series must name its axes, so an axis with no id is reached only by a series added
        // later with the id the model made up for it
        const unnamed: ChartDocument = {
            version: 1,
            axes: [
                { dimension: "x", scale: "time" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [],
        };
        const { container, chart } = draw({ document: unnamed, cells: false });
        const model = chart().model;
        const made = model.get("chart-state").axes[0]?.id as string;
        model.run("series.add", {
            id: "a",
            kind: "line",
            xAxisId: made,
            yAxisId: "y",
        });
        await tick();
        // the model named the axis: no word of the app's, so the x header names nothing
        expect(texts(container, "data-table-sort")).toEqual(["a"]);
        const corner = all(container, "data-table-header")[0];
        expect(corner?.tagName).toBe("TD");
        expect(corner?.textContent).toBe("");
        expect(corner?.hasAttribute("aria-sort")).toBe(false);
        expect(corner?.getAttribute("data-sorted")).toBe("ascending");
        expect(corner?.getAttribute("data-axis-id")).toBe(made);
    });

    it("writes its values with the root's `format`: Intl values, gaps and missing points empty", () => {
        const data = createChartData();
        data.set("a", {
            x: f(Date.UTC(2025, 0, 1), Date.UTC(2025, 0, 2)),
            y: f(1234.5, Number.NaN),
        });
        data.set("b", { x: f(Date.UTC(2025, 0, 2)), y: f(-2) });
        const { container } = draw({
            data,
            cells: false,
            root: {
                format: chartFormat({ locale: "en-US", timeZone: "UTC" }),
            },
        });
        expect(grid(container)).toEqual([
            ["Jan 1, 2025", "1,234.5", ""],
            ["Jan 2, 2025", "", "-2"],
        ]);
    });
});
