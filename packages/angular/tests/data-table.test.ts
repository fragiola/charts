// `[chartDataTable]` in Angular, as packages/react's data-table and data-table-join tests and
// packages/vue's data-table test check it (decisions 193, 196): several series joined on x,
// sortable columns with `aria-sort`, virtualised rows with the real count and places, the app's
// caption, header and cells, the default structure with the root's `format`, and a join extended
// by appends.
import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { describe, expect, it, vi } from "vitest";
import { chartFormat } from "../src/format.ts";
import {
    type ChartData,
    ChartDataTable,
    type ChartDocument,
    type ChartFormat,
    type ChartTableSort,
    createChartData,
    type SeriesSpec,
} from "../src/index.ts";
import { BARS, createData, fakeHost, LINES } from "./fixtures/chart.ts";
import { hostOf } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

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

const f = (...values: number[]) => Float64Array.from(values);
const all = (container: Element, name: string) => [
    ...container.querySelectorAll<HTMLElement>(`[data-charts-part="${name}"]`),
];
const texts = (container: Element, name: string) =>
    all(container, name).map((element) => element.textContent?.trim());
/** The rendered rows as their cells' text. */
const grid = (container: Element) =>
    all(container, "data-table-row").map((row) =>
        [...row.children].map((cell) => cell.textContent?.trim()),
    );

/** The app's cells: the key, and each series' value or `none`. */
const CELLS = `<ng-template chartDataTableRowTemplate let-row><th scope="row">{{ row.key }}</th>@for (cell of row.cells; track cell.seriesId) {<td>{{ cell.index === undefined ? "none" : cell.value }}</td>}</ng-template>`;
const SORTABLE_HEADER = `<ng-template chartDataTableHeaderTemplate><th chartDataTableHeader><button chartDataTableSort>X</button></th><th chartDataTableHeader seriesId="a"><button chartDataTableSort>A</button></th><th chartDataTableHeader seriesId="b">B, not sortable</th></ng-template>`;

/** Two short series with one shared x, a duplicate x and a gap. */
function joinData(): ChartData {
    const data = createChartData();
    data.set("a", { x: f(1, 2, 2, 4), y: f(10, 20, 21, 40) });
    data.set("b", { x: f(2, 3, 4), y: f(-2, Number.NaN, -4) });
    return data;
}

/** A table in a chart: its bindings and content (default: the cells above). */
function inChart(
    document: ChartDocument,
    data: ChartData,
    options: {
        table?: string;
        content?: string;
        root?: string;
        fields?: Record<string, unknown>;
        format?: ChartFormat;
    } = {},
) {
    return render(
        hostOf(
            `<div chartRoot [document]="document" [data]="data" [host]="host" [format]="format"
                [chartRef]="capture" ${options.root ?? ""}>
                <div chartDataTable [rowHeight]="20" ${options.table ?? ""}>${options.content ?? CELLS}</div>
            </div>`,
            {
                document,
                data,
                host: fakeHost(),
                format: options.format,
                ...options.fields,
            },
        ),
    );
}

async function scrollTo(
    fixture: Parameters<typeof settle>[0],
    scroller: HTMLElement,
    top: number,
    height: number,
) {
    Object.defineProperty(scroller, "clientHeight", {
        value: height,
        configurable: true,
    });
    scroller.scrollTop = top;
    scroller.dispatchEvent(new Event("scroll"));
    await settle(fixture);
}

function sortable(table = "", fields: Record<string, unknown> = {}) {
    return inChart(LINES, joinData(), {
        table,
        content: CELLS + SORTABLE_HEADER,
        fields,
    });
}

describe("[chartDataTable]: several series in one table", () => {
    it("joins the document's series on x: a row per x, a row per duplicate, a cell with no point", async () => {
        const { element } = await inChart(LINES, joinData());
        expect(grid(element)).toEqual([
            ["1", "10", "none"],
            ["2", "20", "-2"],
            ["2", "21", "none"],
            ["3", "none", "NaN"],
            ["4", "40", "-4"],
        ]);
        // five rows and the default header's
        expect(
            element.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("6");
        expect(
            all(element, "data-table-row").map((row) =>
                row.getAttribute("aria-rowindex"),
            ),
        ).toEqual(["2", "3", "4", "5", "6"]);
    });

    it("takes the series to show, in the order given, and follows the data", async () => {
        const data = joinData();
        const { fixture, element } = await inChart(LINES, data, {
            table: `[seriesIds]="['b']"`,
        });
        expect(grid(element)).toEqual([
            ["2", "-2"],
            ["3", "NaN"],
            ["4", "-4"],
        ]);
        data.append("b", { x: [5], y: [-5] });
        await settle(fixture);
        expect(grid(element).at(-1)).toEqual(["5", "-5"]);
        expect(
            element.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("5");
    });

    it("extends its rows as a stream appends, and joins again on any other change", async () => {
        const data = joinData();
        const { fixture, element } = await inChart(LINES, data, {
            table: `[overscan]="20"`,
        });
        const first = joins.count;
        data.append("a", { x: [5, 6], y: [50, 60] });
        await settle(fixture);
        data.append("b", { x: [6, 7], y: [-6, -7] });
        await settle(fixture);
        // an append at a key the table has already (b's 6, then a's 7) joins into its row
        data.append("a", { x: [7], y: [70] });
        await settle(fixture);
        expect(grid(element)).toEqual([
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
        await settle(fixture);
        expect(joins.count).toBe(before + 1);
        expect(grid(element).slice(-2)).toEqual([
            ["7", "none", "-7"],
            ["8", "80", "none"],
        ]);
        data.append("b", { x: [9], y: [-9] });
        await settle(fixture);
        expect(grid(element).at(-1)).toEqual(["9", "none", "-9"]);
        expect(
            element.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("11");
    });

    it("extends the join, not making it again, when its own series are appended to", async () => {
        const data = createChartData();
        data.set("a", { x: f(1, 2), y: f(10, 20) });
        data.set("b", { x: f(2, 3), y: f(-2, -3) });
        const { fixture, element } = await inChart(LINES, data, {
            table: `[overscan]="20"`,
        });
        const first = joins.count;
        data.append("a", { x: [4, 5], y: [40, 50] });
        await settle(fixture);
        data.append("b", { x: [6], y: [-6] });
        await settle(fixture);
        expect(joins.count).toBe(first);
        expect(grid(element)).toEqual([
            ["1", "10", "none"],
            ["2", "20", "-2"],
            ["3", "none", "-3"],
            ["4", "40", "none"],
            ["5", "50", "none"],
            ["6", "none", "-6"],
        ]);
        data.update("a", { x: 7, y: 70 });
        await settle(fixture);
        expect(joins.count).toBe(first + 1);
        expect(grid(element).at(-1)).toEqual(["7", "70", "none"]);
    });

    it("reads a store beside the chart through `data`, and throws with neither", async () => {
        const { element } = await render(
            hostOf(
                `<div chartDataTable [seriesIds]="['a', 'b']" [rowHeight]="20" [data]="data">${CELLS}</div>`,
                { data: joinData() },
            ),
        );
        expect(grid(element)[1]).toEqual(["2", "20", "-2"]);
        // beside a chart there are no names for a default header: none is rendered
        expect(all(element, "data-table-head")).toHaveLength(0);
        expect(
            element.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("5");
        await expect(
            render(hostOf(`<div chartDataTable [rowHeight]="20"></div>`)),
        ).rejects.toThrow(/inside \[chartRoot\] or get `data`/);
    });

    it("is the same table for a chart drawn on a canvas: it reads the store, not the marks", async () => {
        const data = joinData();
        const table = `<div chartDataTable [rowHeight]="20">${CELLS}</div>`;
        const fields = { document: LINES, data, host: fakeHost() };
        const svg = await render(
            hostOf(
                `<div chartRoot [document]="document" [data]="data" [host]="host">
                    <svg chartPlot><svg:g chartSeries /></svg>${table}
                </div>`,
                fields,
            ),
        );
        // no mark is drawn here at all: a painter's canvas would sit in this layer
        const bare = await render(
            hostOf(
                `<div chartRoot [document]="document" [data]="data" [host]="host">
                    <svg chartPlot><svg:g chartLayer /></svg>${table}
                </div>`,
                fields,
            ),
        );
        expect(grid(bare.element)).toEqual(grid(svg.element));
    });

    it("joins bars on their categories, and reads a horizontal bar's values from its x", async () => {
        const data = createData();
        const format = chartFormat({ locale: "en-US" });
        const bars = await inChart(BARS, data, { content: "", format });
        expect(grid(bars.element)).toEqual([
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
        const sideways = await inChart(horizontal, data, {
            content: "",
            format,
        });
        expect(grid(sideways.element)).toEqual([
            ["jan", "3"],
            ["feb", "5"],
            ["mar", "2"],
        ]);
        expect(texts(sideways.element, "data-table-sort")).toEqual([
            "month",
            "h",
        ]);
    });
});

describe("[chartDataTable]: a reversed axis", () => {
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
            inChart(chart(reversed), data, { content: "", format });
        // top-down, as a band y axis reads by default
        expect(grid((await table(false)).element).map((row) => row[0])).toEqual(
            ["jan", "feb", "mar"],
        );
        // bottom-up on screen: the first row is the top bar, the last category
        const { fixture, element } = await table(true);
        expect(grid(element).map((row) => row[0])).toEqual([
            "mar",
            "feb",
            "jan",
        ]);
        expect(
            all(element, "data-table-header")[0]?.getAttribute("aria-sort"),
        ).toBe("descending");
        // a sort chosen wins
        all(element, "data-table-sort")[0]?.click();
        await settle(fixture);
        expect(grid(element).map((row) => row[0])).toEqual([
            "jan",
            "feb",
            "mar",
        ]);
    });
});

describe("[chartDataTable]: sorting", () => {
    const sorts = (container: Element) =>
        all(container, "data-table-header").map((header) =>
            header.getAttribute("aria-sort"),
        );
    const press = async (
        fixture: Parameters<typeof settle>[0],
        container: Element,
        index: number,
    ) => {
        all(container, "data-table-sort")[index]?.click();
        await settle(fixture);
    };

    it("starts by x ascending: the x header says so, a series' header says nothing", async () => {
        const { element } = await sortable();
        expect(sorts(element)).toEqual(["ascending", null, null]);
        const headers = all(element, "data-table-header");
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
        const buttons = all(element, "data-table-sort");
        expect(buttons.map((button) => button.tagName)).toEqual([
            "BUTTON",
            "BUTTON",
        ]);
        expect(buttons[0]?.getAttribute("type")).toBe("button");
    });

    it("renders a sort before the next task, as a change of the chart (zoneless Angular would render it later)", async () => {
        const { element } = await sortable();
        all(element, "data-table-sort")[1]?.click();
        await Promise.resolve();
        expect(sorts(element)).toEqual([null, "ascending", null]);
        expect(
            all(element, "data-table-sort")[1]?.getAttribute("data-sorted"),
        ).toBe("ascending");
    });

    it("a sort button sorts by its column, ascending then descending; rows with no point stay last", async () => {
        const changes: ChartTableSort[] = [];
        const { fixture, element } = await sortable(
            `(sortChange)="changes.push($event)"`,
            { changes },
        );
        await press(fixture, element, 1);
        expect(sorts(element)).toEqual([null, "ascending", null]);
        expect(grid(element).map((row) => row[1])).toEqual([
            "10",
            "20",
            "21",
            "40",
            "none",
        ]);
        expect(
            all(element, "data-table-sort")[1]?.getAttribute("data-sorted"),
        ).toBe("ascending");
        await press(fixture, element, 1);
        expect(sorts(element)).toEqual([null, "descending", null]);
        expect(grid(element).map((row) => row[1])).toEqual([
            "40",
            "21",
            "20",
            "10",
            "none",
        ]);
        // the rows keep their real places: the index is the place in the sorted table
        expect(
            all(element, "data-table-row").map((row) =>
                row.getAttribute("aria-rowindex"),
            ),
        ).toEqual(["2", "3", "4", "5", "6"]);
        await press(fixture, element, 0);
        await press(fixture, element, 0);
        expect(sorts(element)).toEqual(["descending", null, null]);
        expect(grid(element).map((row) => row[0])).toEqual([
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

    it("starts from `defaultSort`, and follows `[sort]` when the app holds it", async () => {
        const initial = await sortable(
            `[defaultSort]="{ seriesId: 'b', direction: 'ascending' }"`,
        );
        expect(sorts(initial.element)).toEqual([null, null, "ascending"]);
        expect(grid(initial.element).map((row) => row[2])).toEqual([
            "-4",
            "-2",
            // the rows with no point of the series and its gap: last, in x order
            "none",
            "none",
            "NaN",
        ]);
        initial.fixture.destroy();

        const changes: ChartTableSort[] = [];
        const sort = signal<ChartTableSort>({
            seriesId: "a",
            direction: "descending",
        });
        const { fixture, element } = await sortable(
            `[sort]="sort()" (sortChange)="changes.push($event)"`,
            { changes, sort },
        );
        expect(sorts(element)).toEqual([null, "descending", null]);
        // the app is asked, and nothing changes until it answers
        await press(fixture, element, 0);
        expect(changes).toEqual([{ direction: "ascending" }]);
        expect(sorts(element)).toEqual([null, "descending", null]);
        sort.set({ direction: "descending" });
        await settle(fixture);
        expect(sorts(element)).toEqual(["descending", null, null]);
        expect(grid(element)[0]?.[0]).toBe("4");
    });

    it("works with a two-way binding", async () => {
        const sort = signal<ChartTableSort | undefined>(undefined);
        const { fixture, element } = await sortable(`[(sort)]="sort"`, {
            sort,
        });
        await press(fixture, element, 1);
        expect(sort()).toEqual({ seriesId: "a", direction: "ascending" });
        expect(sorts(element)).toEqual([null, "ascending", null]);
    });

    it("ignores a sort by a series that is not a column: by x in its direction, and says so", async () => {
        const changes: ChartTableSort[] = [];
        const { fixture, element } = await inChart(LINES, joinData(), {
            table: `[seriesIds]="['a']" [sort]="{ seriesId: 'b', direction: 'descending' }" (sortChange)="changes.push($event)"`,
            fields: { changes },
        });
        expect(sorts(element)).toEqual(["descending", null]);
        expect(grid(element).map((row) => row[0])).toEqual([
            "4",
            "2",
            "2",
            "1",
        ]);
        const table = fixture.debugElement
            .query(By.directive(ChartDataTable))
            .injector.get(ChartDataTable);
        expect(table.state().sort).toEqual({ direction: "descending" });
        expect(changes).toEqual([]);
    });

    it("a header or a sort button outside its table is a wiring mistake", () => {
        expect(() =>
            TestBed.createComponent(hostOf(`<th chartDataTableHeader></th>`)),
        ).toThrow(/inside the header of \[chartDataTable\]/);
        expect(() =>
            TestBed.createComponent(
                hostOf(
                    `<div chartDataTable [rowHeight]="20" [data]="data" [seriesIds]="['a']">
                        <ng-template chartDataTableHeaderTemplate><button chartDataTableSort></button></ng-template>
                    </div>`,
                    { data: joinData() },
                ),
            ).detectChanges(),
        ).toThrow(/inside \[chartDataTableHeader\]/);
    });
});

describe("[chartDataTable]: virtualised rows", () => {
    const thousand = (overscan: number) =>
        inChart(LINES, createData(), {
            table: `[seriesIds]="['a']" [overscan]="${overscan}"`,
            content: `${CELLS}<ng-template chartDataTableHeaderTemplate><th>x</th></ng-template>`,
        });

    it("renders the rows in view only, with the real count and places", async () => {
        const { fixture, element } = await thousand(2);
        const scroller = all(element, "data-table")[0] as HTMLDivElement;
        expect(scroller.style.overflow).toBe("auto");
        expect(
            element.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("1001");
        // jsdom has no layout: a zero-height view reaches no row, and renders the overscan
        const rows = all(element, "data-table-row");
        expect(rows.length).toBe(2);
        expect(rows[0]?.getAttribute("aria-rowindex")).toBe("2");

        await scrollTo(fixture, scroller, 2000, 100);
        const after = all(element, "data-table-row");
        expect(after[0]?.getAttribute("data-row")).toBe("98");
        expect(after[0]?.getAttribute("aria-rowindex")).toBe("100");
        // rows 100 to 104 fill the view exactly: no row past it
        expect(after.length).toBe(2 + 5 + 2);
        const spacers = all(element, "data-table-spacer");
        expect(spacers[0]?.style.height).toBe("1960px");
        expect(spacers[1]?.style.height).toBe(`${(1000 - 107) * 20}px`);
        expect(
            spacers.map((spacer) => spacer.getAttribute("aria-hidden")),
        ).toEqual(["true", "true"]);
        // destroyed, it stops listening
        const remove = vi.spyOn(scroller, "removeEventListener");
        fixture.destroy();
        expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function));
    });

    it("leaves no blank strip under a header that scrolls away, with no overscan", async () => {
        // a caption and a header 40 px tall above the rows, scrolling with them (not sticky)
        const scrolled = { top: 0 };
        const spy = vi
            .spyOn(HTMLElement.prototype, "getBoundingClientRect")
            .mockImplementation(function (this: HTMLElement) {
                const spacer =
                    this.getAttribute("data-charts-part") ===
                        "data-table-spacer" &&
                    this.previousElementSibling === null;
                const top = spacer ? 40 - scrolled.top : 0;
                return { top, left: 0, width: 0, height: 0 } as DOMRect;
            });
        const { fixture, element } = await thousand(0);
        const scroller = all(element, "data-table")[0] as HTMLDivElement;
        scrolled.top = 100;
        await scrollTo(fixture, scroller, 100, 100);
        // the view shows content 100 to 200: rows start at 40, so rows 3 to 7 are in it
        expect(
            all(element, "data-table-row").map((row) =>
                row.getAttribute("data-row"),
            ),
        ).toEqual(["3", "4", "5", "6", "7"]);
        expect(all(element, "data-table-spacer")[0]?.style.height).toBe("60px");
        spy.mockRestore();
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
        const { fixture, element } = await render(
            hostOf(
                `<div><div chartDataTable [data]="data" [seriesIds]="['a', 'b', 'c']" [rowHeight]="24">
                    ${CELLS}<ng-template chartDataTableHeaderTemplate><th>x</th></ng-template>
                </div></div>`,
                { data },
            ),
        );
        const scroller = all(element, "data-table")[0] as HTMLDivElement;
        expect(
            element.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("1000001");
        const height = () =>
            all(element, "data-table-spacer").reduce(
                (sum, spacer) => sum + Number.parseFloat(spacer.style.height),
                all(element, "data-table-row").length * 24,
            );
        // (jsdom keeps six digits of a length: the sum is exact in a browser, and in the core's test)
        expect(Math.abs(height() - 15_000_000)).toBeLessThan(200);

        await scrollTo(fixture, scroller, 7_500_000 - 120, 240);
        const middle = all(element, "data-table-row");
        expect(middle.length).toBeLessThan(40);
        const first = Number(middle[0]?.getAttribute("data-row"));
        expect(first).toBeGreaterThan(499_000);
        expect(first).toBeLessThan(501_000);
        expect(middle[0]?.getAttribute("aria-rowindex")).toBe(
            String(first + 2),
        );
        expect(middle[0]?.children[0]?.textContent).toBe(String(first * 1000));
        expect(middle[0]?.children).toHaveLength(4);

        await scrollTo(fixture, scroller, 15_000_000 - 240, 240);
        const last = all(element, "data-table-row").at(-1);
        expect(last?.getAttribute("aria-rowindex")).toBe("1000001");
        expect(last?.children[0]?.textContent).toBe("999999000");
        expect(all(element, "data-table-row").length).toBeLessThan(40);
    });
});

describe("[chartDataTable]: caption, default structure and the contract", () => {
    it("the caption names the table and the scrolling region, which the keyboard reaches", async () => {
        for (const [table, content] of [
            [`caption="Every point"`, CELLS],
            [
                "",
                `${CELLS}<ng-template chartDataTableCaptionTemplate>Every point</ng-template>`,
            ],
        ] as const) {
            const { element } = await inChart(LINES, joinData(), {
                table,
                content,
            });
            const scroller = all(element, "data-table")[0] as HTMLDivElement;
            const caption = element.querySelector("caption");
            expect(caption?.textContent?.trim()).toBe("Every point");
            expect(caption?.getAttribute("data-charts-part")).toBe(
                "data-table-caption",
            );
            expect(caption?.parentElement?.tagName).toBe("TABLE");
            expect(scroller.getAttribute("role")).toBe("region");
            expect(scroller.getAttribute("aria-labelledby")).toBe(caption?.id);
            expect(caption?.id).not.toBe("");
            expect(scroller.tabIndex).toBe(0);
        }
    });

    it("without a caption the region has no role, and the app's own attributes win", async () => {
        const { element } = await render(
            hostOf(
                `<div><div chartDataTable [rowHeight]="20" [data]="data" [seriesIds]="['a']"
                    tabindex="-1" aria-label="Points" role="group">${CELLS}</div></div>`,
                { data: joinData() },
            ),
        );
        const scroller = all(element, "data-table")[0] as HTMLDivElement;
        expect(element.querySelector("caption")).toBeNull();
        expect(scroller.getAttribute("role")).toBe("group");
        expect(scroller.getAttribute("aria-labelledby")).toBeNull();
        expect(scroller.tabIndex).toBe(-1);
    });

    it("`headerRow` false is no header row", async () => {
        const { element } = await inChart(LINES, joinData(), {
            table: `headerRow="false"`,
        });
        expect(all(element, "data-table-head")).toHaveLength(0);
        expect(
            element.querySelector("table")?.getAttribute("aria-rowcount"),
        ).toBe("5");
    });

    it("with no template it draws headers and cells with no word of the library's", async () => {
        const { element } = await inChart(LINES, joinData(), { content: "" });
        // the names are the app's own ids: the x axis' and the series'
        expect(texts(element, "data-table-sort")).toEqual(["x", "a", "b"]);
        // no format: the main entry formats nothing, so the cells hold no text
        expect(grid(element)[0]).toEqual(["", "", ""]);
        const row = all(element, "data-table-row")[1] as HTMLElement;
        expect(row.children[0]?.tagName).toBe("TH");
        expect(row.children[0]?.getAttribute("scope")).toBe("row");
        const cell = row.children[1] as HTMLElement;
        expect(cell.getAttribute("data-charts-part")).toBe("data-table-cell");
        expect(cell.getAttribute("data-series-id")).toBe("a");
        expect(cell.getAttribute("data-series-index")).toBe("1");
        expect(cell.getAttribute("data-index")).toBe("1");
        // a cell with no point says so as data
        const empty = all(element, "data-table-row")[0]?.children[2];
        expect(empty?.getAttribute("data-empty")).toBe("");
        expect(empty?.hasAttribute("data-index")).toBe(false);
        expect(element.querySelectorAll("[class]")).toHaveLength(0);
        // every element it renders is a part
        const table = all(element, "data-table")[0] as HTMLElement;
        expect(
            [...table.querySelectorAll("*")].filter(
                (node) => !node.hasAttribute("data-charts-part"),
            ),
        ).toEqual([]);
    });

    it("from rows, the default x header is the app's x field, never the generated axis id", async () => {
        const rows = [
            { month: "Jan", revenue: 12, cost: 8 },
            { month: "Feb", revenue: 18, cost: 9 },
        ];
        const series = signal<SeriesSpec[]>([
            { kind: "line", x: "month", y: "revenue" },
            { kind: "line", x: "month", y: "cost" },
        ]);
        const { fixture, element } = await render(
            hostOf(
                `<div chartRoot [rows]="rows" [series]="series()" [host]="host">
                    <div chartDataTable [rowHeight]="20"></div>
                </div>`,
                { rows, series, host: fakeHost() },
            ),
        );
        expect(texts(element, "data-table-sort")).toEqual([
            "month",
            "revenue",
            "cost",
        ]);
        // the axis the column is joined on is still said as data
        expect(
            all(element, "data-table-header")[0]?.getAttribute("data-axis-id"),
        ).toBe("x");
        // horizontal bars sit on their y field's categories: that is the table's first column
        series.set([{ kind: "bar", x: "revenue", y: "month" }]);
        await settle(fixture);
        expect(texts(element, "data-table-sort")).toEqual(["month", "revenue"]);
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
        const { fixture, component, element } = await inChart(
            unnamed,
            joinData(),
            { content: "" },
        );
        const model = component.chart?.model;
        const made = model?.get("chart-state").axes[0]?.id as string;
        model?.run("series.add", {
            id: "a",
            kind: "line",
            xAxisId: made,
            yAxisId: "y",
        });
        await settle(fixture);
        // the model named the axis: no word of the app's, so the x header names nothing
        expect(texts(element, "data-table-sort")).toEqual(["a"]);
        const corner = all(element, "data-table-header")[0];
        expect(corner?.tagName).toBe("TD");
        expect(corner?.textContent).toBe("");
        expect(corner?.hasAttribute("aria-sort")).toBe(false);
        expect(corner?.getAttribute("data-sorted")).toBe("ascending");
        expect(corner?.getAttribute("data-axis-id")).toBe(made);
    });

    it("writes its values with the root's `format`: Intl values, gaps and missing points empty", async () => {
        const data = createChartData();
        data.set("a", {
            x: f(Date.UTC(2025, 0, 1), Date.UTC(2025, 0, 2)),
            y: f(1234.5, Number.NaN),
        });
        data.set("b", { x: f(Date.UTC(2025, 0, 2)), y: f(-2) });
        const { element } = await inChart(LINES, data, {
            content: "",
            format: chartFormat({ locale: "en-US", timeZone: "UTC" }),
        });
        expect(grid(element)).toEqual([
            ["Jan 1, 2025", "1,234.5", ""],
            ["Jan 2, 2025", "", "-2"],
        ]);
    });
});
