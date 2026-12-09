// The few-lines path in Vue (packages/react's tests/rows.test.tsx): `Chart.Root` given rows and
// series keeps its chart across renders, follows other values in place, reports the rows' issues
// as an event, and sizes itself from `aspect`, `width` and `height`.
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h, nextTick, shallowRef } from "vue";
import {
    Chart,
    type ChartContextValue,
    createDataTable,
    type SeriesSpec,
    type ValidationIssue,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.ts";

type Into = { current: ChartContextValue | null };
const HOST = fakeHost();

const SALES = [
    { month: "Jan", revenue: 120, cost: 80 },
    { month: "Feb", revenue: 180, cost: 95 },
    { month: "Mar", revenue: 150, cost: 110 },
    { month: "Apr", revenue: 210, cost: 100 },
];
const LINE: readonly SeriesSpec[] = [
    { kind: "line", x: "month", y: "revenue" },
];

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

/** The minimal chart of the README, its props from a reactive record. */
function sales(props: () => Record<string, unknown>, into?: Into) {
    return mount(
        () =>
            h(
                Chart.Root,
                { rows: SALES, series: LINE, host: HOST, ...props() },
                () => [
                    h(Chart.Plot, { "aria-label": "Revenue per month" }, () => [
                        h(Chart.Gridlines, { axisId: "y" }),
                        h(Chart.Series),
                        h(Chart.Axis, { axisId: "x" }),
                        h(Chart.Axis, { axisId: "y" }),
                    ]),
                    into ? h(Capture, { into }) : null,
                ],
            ),
        { attachTo: document.body },
    );
}

describe("a chart from an array of objects", () => {
    it("draws the line and the axes with no scale, tick or colour configuration", async () => {
        const wrapper = sales(() => ({}));
        await nextTick();
        expect(part(wrapper.element, "line")).toHaveLength(1);
        expect(part(wrapper.element, "axis")).toHaveLength(2);
        expect(part(wrapper.element, "axis-tick").length).toBeGreaterThan(4);
    });

    it("keeps its chart for inline rows and series with the same content", async () => {
        const into: Into = { current: null };
        const props = shallowRef<Record<string, unknown>>({});
        sales(() => props.value, into);
        await nextTick();
        const first = into.current;
        const model = first?.model;
        const revision = first?.data.revision();
        model?.run("viewport.zoom", { axisId: "x", domain: [1, 3] });
        props.value = {
            rows: SALES.map((row) => ({ ...row })),
            series: [{ kind: "line", x: "month", y: "revenue" }],
        };
        await nextTick();
        expect(into.current?.model).toBe(model);
        expect(into.current?.data.revision()).toBe(revision);
        expect(into.current?.model.is("viewport-zoomed")).toBe(true);
    });

    it("updates the chart in place for other values of the same series, and is a new chart for other series", async () => {
        const into: Into = { current: null };
        const two: readonly SeriesSpec[] = [
            { kind: "line", x: "month", y: "revenue" },
            { kind: "line", x: "month", y: "cost" },
        ];
        const props = shallowRef<Record<string, unknown>>({ series: two });
        const wrapper = sales(() => props.value, into);
        await nextTick();
        const model = into.current?.model;
        model?.run("series.hide", { seriesId: "cost" });
        await nextTick();
        const before = part(wrapper.element, "line")[0]?.getAttribute("d");
        props.value = {
            series: two,
            rows: [
                ...SALES.map((row) => ({ ...row, revenue: row.revenue * 3 })),
                { month: "May", revenue: 900, cost: 10 },
            ],
        };
        await nextTick();
        expect(into.current?.model).toBe(model);
        expect(model?.is("series-hidden", { seriesId: "cost" })).toBe(true);
        expect(into.current?.data.get("revenue")?.length).toBe(5);
        expect(part(wrapper.element, "line")[0]?.getAttribute("d")).not.toBe(
            before,
        );
        props.value = { series: [{ kind: "bar", x: "month", y: "cost" }] };
        await nextTick();
        expect(into.current?.model).not.toBe(model);
        expect(part(wrapper.element, "line")).toHaveLength(0);
        expect(part(wrapper.element, "bar")).toHaveLength(4);
    });

    it("takes columns, and a table the app typed", async () => {
        const columns = {
            month: SALES.map((row) => row.month),
            revenue: SALES.map((row) => row.revenue),
        };
        const byColumns = sales(() => ({ rows: undefined, columns }));
        const byTable = sales(() => ({
            rows: undefined,
            table: createDataTable(SALES),
        }));
        await nextTick();
        expect(part(byColumns.element, "line")[0]?.getAttribute("d")).toBe(
            part(byTable.element, "line")[0]?.getAttribute("d"),
        );
    });

    it("emits the rows' issues, never throws, and an empty list when they are gone", async () => {
        const issues: (readonly ValidationIssue[])[] = [];
        const props = shallowRef<Record<string, unknown>>({
            series: [{ kind: "line", x: "month", y: "profit" }],
        });
        const wrapper = sales(() => ({
            ...props.value,
            onIssues: (found: readonly ValidationIssue[]) => issues.push(found),
        }));
        await nextTick();
        expect(issues).toEqual([
            [{ path: "/series/0/y", message: 'names no field ("profit")' }],
        ]);
        expect(wrapper.element.hasAttribute("data-invalid")).toBe(true);
        expect(part(wrapper.element, "line")).toHaveLength(0);
        props.value = {
            series: [{ kind: "line", x: "month", y: "profit" }],
            rows: [...SALES, { month: "May", revenue: 90, cost: 70 }],
        };
        await nextTick();
        expect(issues).toHaveLength(1);
        props.value = {};
        await nextTick();
        expect(issues[1]).toEqual([]);
        expect(wrapper.element.hasAttribute("data-invalid")).toBe(false);
        expect(part(wrapper.element, "line")).toHaveLength(1);
    });
});

describe("the root's size", () => {
    it("is its container's width with an aspect, or the size given", async () => {
        const props = shallowRef<Record<string, unknown>>({ aspect: 2 });
        const wrapper = sales(() => props.value);
        await nextTick();
        const root = wrapper.element as HTMLElement;
        expect(root.style.aspectRatio).toMatch(/^2( \/ 1)?$/);
        expect(root.style.width).toBe("");
        props.value = { width: 480, height: "20rem" };
        await nextTick();
        expect(root.style.aspectRatio).toBe("");
        expect(root.style.width).toBe("480px");
        expect(root.style.height).toBe("20rem");
        props.value = {};
        await nextTick();
        expect(root.getAttribute("style")).toBe("position: relative;");
    });
});
