// The few-lines path in Angular (packages/react's tests/rows.test.tsx, packages/vue's
// tests/rows.test.ts): `[chartRoot]` given rows and series keeps its chart across renders, follows
// other values in place, reports the rows' issues as an output, and sizes itself from `aspect`,
// `width` and `height`.
import { signal } from "@angular/core";
import { describe, expect, it } from "vitest";
import {
    createDataTable,
    type SeriesSpec,
    type ValidationIssue,
} from "../src/index.ts";
import { fakeHost } from "./fixtures/chart.ts";
import { hostOf, part } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

const SALES = [
    { month: "Jan", revenue: 120, cost: 80 },
    { month: "Feb", revenue: 180, cost: 95 },
    { month: "Mar", revenue: 150, cost: 110 },
    { month: "Apr", revenue: 210, cost: 100 },
];
const LINE: readonly SeriesSpec[] = [
    { kind: "line", x: "month", y: "revenue" },
];

/** The minimal chart of the README; `inputs` is a signal of the root's other inputs. */
function sales(inputs: ReturnType<typeof signal<Record<string, unknown>>>) {
    return render(
        hostOf(
            `<div chartRoot [rows]="given('rows', rows)" [series]="given('series', line)" [host]="host"
                [columns]="inputs().columns" [table]="inputs().table" [aspect]="inputs().aspect"
                [width]="inputs().width" [height]="inputs().height"
                [chartRef]="capture" (issues)="issues.push($event)">
                <svg chartPlot aria-label="Revenue per month">
                    <svg:g chartGridlines axisId="y" />
                    <svg:g chartSeries />
                    <svg:g chartAxis axisId="x" />
                    <svg:g chartAxis axisId="y" />
                </svg>
            </div>`,
            {
                rows: SALES,
                line: LINE,
                host: fakeHost(),
                inputs,
                // an input the test gives, even undefined, wins over the README's
                given(
                    this: { inputs: () => Record<string, unknown> },
                    key: string,
                    fallback: unknown,
                ) {
                    const record = this.inputs();
                    return key in record ? record[key] : fallback;
                },
                issues: [] as (readonly ValidationIssue[])[],
            },
        ),
    );
}

describe("a chart from an array of objects", () => {
    it("draws the line and the axes with no scale, tick or colour configuration", async () => {
        const { element } = await sales(signal({}));
        expect(part(element, "line")).toHaveLength(1);
        expect(part(element, "axis")).toHaveLength(2);
        expect(part(element, "axis-tick").length).toBeGreaterThan(4);
    });

    it("keeps its chart for inline rows and series with the same content", async () => {
        const inputs = signal<Record<string, unknown>>({});
        const { fixture, component } = await sales(inputs);
        const first = component.chart;
        const model = first?.model;
        const revision = first?.data.revision();
        model?.run("viewport.zoom", { axisId: "x", domain: [1, 3] });
        inputs.set({
            rows: SALES.map((row) => ({ ...row })),
            series: [{ kind: "line", x: "month", y: "revenue" }],
        });
        await settle(fixture);
        expect(component.chart?.model).toBe(model);
        expect(component.chart?.data.revision()).toBe(revision);
        expect(component.chart?.model.is("viewport-zoomed")).toBe(true);
    });

    it("updates the chart in place for other values of the same series, and is a new chart for other series", async () => {
        const two: readonly SeriesSpec[] = [
            { kind: "line", x: "month", y: "revenue" },
            { kind: "line", x: "month", y: "cost" },
        ];
        const inputs = signal<Record<string, unknown>>({ series: two });
        const { fixture, element, component } = await sales(inputs);
        const model = component.chart?.model;
        model?.run("series.hide", { seriesId: "cost" });
        await settle(fixture);
        const before = part(element, "line")[0]?.getAttribute("d");
        inputs.set({
            series: two,
            rows: [
                ...SALES.map((row) => ({ ...row, revenue: row.revenue * 3 })),
                { month: "May", revenue: 900, cost: 10 },
            ],
        });
        await settle(fixture);
        expect(component.chart?.model).toBe(model);
        expect(model?.is("series-hidden", { seriesId: "cost" })).toBe(true);
        expect(component.chart?.data.get("revenue")?.length).toBe(5);
        expect(part(element, "line")[0]?.getAttribute("d")).not.toBe(before);
        inputs.set({ series: [{ kind: "bar", x: "month", y: "cost" }] });
        await settle(fixture);
        expect(component.chart?.model).not.toBe(model);
        expect(part(element, "line")).toHaveLength(0);
        expect(part(element, "bar")).toHaveLength(4);
    });

    it("takes columns, and a table the app typed", async () => {
        const columns = {
            month: SALES.map((row) => row.month),
            revenue: SALES.map((row) => row.revenue),
        };
        const byColumns = await sales(signal({ rows: undefined, columns }));
        const byTable = await sales(
            signal({ rows: undefined, table: createDataTable(SALES) }),
        );
        expect(part(byColumns.element, "line")[0]?.getAttribute("d")).toBe(
            part(byTable.element, "line")[0]?.getAttribute("d"),
        );
    });

    it("emits the rows' issues, never throws, and an empty list when they are gone", async () => {
        const inputs = signal<Record<string, unknown>>({
            series: [{ kind: "line", x: "month", y: "profit" }],
        });
        const { fixture, element, component } = await sales(inputs);
        const issues = component.issues as (readonly ValidationIssue[])[];
        const root = part(element, "root")[0] as HTMLElement;
        expect(issues).toEqual([
            [{ path: "/series/0/y", message: 'names no field ("profit")' }],
        ]);
        expect(root.hasAttribute("data-invalid")).toBe(true);
        expect(part(element, "line")).toHaveLength(0);
        inputs.set({
            series: [{ kind: "line", x: "month", y: "profit" }],
            rows: [...SALES, { month: "May", revenue: 90, cost: 70 }],
        });
        await settle(fixture);
        expect(issues).toHaveLength(1);
        inputs.set({});
        await settle(fixture);
        expect(issues[1]).toEqual([]);
        expect(root.hasAttribute("data-invalid")).toBe(false);
        expect(part(element, "line")).toHaveLength(1);
    });
});

describe("the root's size", () => {
    it("is its container's width with an aspect, or the size given", async () => {
        const inputs = signal<Record<string, unknown>>({ aspect: 2 });
        const { fixture, element } = await sales(inputs);
        const root = part(element, "root")[0] as HTMLElement;
        expect(root.style.aspectRatio).toMatch(/^2( \/ 1)?$/);
        expect(root.style.width).toBe("");
        inputs.set({ width: 480, height: "20rem" });
        await settle(fixture);
        expect(root.style.aspectRatio).toBe("");
        expect(root.style.width).toBe("480px");
        expect(root.style.height).toBe("20rem");
        inputs.set({});
        await settle(fixture);
        expect(root.getAttribute("style")).toBe("position: relative;");
    });
});
