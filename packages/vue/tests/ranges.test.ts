// Two-field series in the Vue parts, as packages/react's tests/ranges.test.tsx checks them:
// floating bars with `base`, `fields` and `data-decreasing`, an area's lower edge as
// `Chart.Line edge="base"`, the base as a second tooltip value, and a data table column per field.
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h, nextTick } from "vue";
import { chartFormat } from "../src/format.ts";
import {
    type BarRect,
    Chart,
    type ChartBarState,
    type ChartContextValue,
    type SeriesSpec,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.ts";

type Into = { current: ChartContextValue | null };
const HOST = fakeHost();
const FORMAT = chartFormat({ locale: "en-US" });

const TEMPERATURES = [
    { month: "Jan", low: 2, high: 9 },
    { month: "Feb", low: 3, high: 11 },
    { month: "Mar", low: 6, high: 4 },
];
const RANGE_BARS: readonly SeriesSpec[] = [
    { kind: "bar", x: "month", y: "high", base: "low" },
];
const AREA: readonly SeriesSpec[] = [
    { kind: "area", x: "day", y: "high", base: "low" },
];
const DAYS = [
    { day: 0, low: 2, high: 9 },
    { day: 1, low: 3, high: 11 },
    { day: 2, low: 1, high: 7 },
];

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

describe("floating bars", () => {
    it("carry their base and fields in the state, and data-decreasing below their base", async () => {
        const states: ChartBarState[] = [];
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    { rows: TEMPERATURES, series: RANGE_BARS, host: HOST },
                    () => [
                        h(Chart.Plot, null, () => [
                            h(Chart.Series, null, {
                                default: () => [
                                    h(Chart.Bars, null, {
                                        default: ({ bar }: { bar: BarRect }) =>
                                            h(
                                                Chart.Bar,
                                                { key: bar.index, bar },
                                                {
                                                    render: ({
                                                        props,
                                                        state,
                                                    }: {
                                                        props: Record<
                                                            string,
                                                            unknown
                                                        >;
                                                        state: ChartBarState;
                                                    }) => {
                                                        states.push(state);
                                                        return [
                                                            h("rect", props),
                                                        ];
                                                    },
                                                },
                                            ),
                                    }),
                                ],
                            }),
                        ]),
                    ],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        expect(
            part(wrapper.element, "bar").map((bar) =>
                bar.hasAttribute("data-decreasing"),
            ),
        ).toEqual([false, false, true]);
        expect(
            states.filter((state) => state.bar.index === 2).at(-1),
        ).toMatchObject({ base: 6, decreasing: true, fields: { base: 6 } });
        wrapper.unmount();
    });

    it("the default tooltip writes the base in a second value, with data-field and no other text", async () => {
        const into: Into = { current: null };
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    {
                        rows: TEMPERATURES,
                        series: RANGE_BARS,
                        host: HOST,
                        format: FORMAT,
                    },
                    () => [
                        h(Chart.Plot, null, () => [h(Chart.Series)]),
                        h(Chart.Tooltip),
                        h(Capture, { into }),
                    ],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const bar = into.current?.engine.get("view").series[0]?.bars[1];
        if (!bar) throw new Error("a bar");
        into.current?.engine.run("hover-at", {
            x: bar.x + bar.width / 2,
            y: bar.y + bar.height / 2,
        });
        await nextTick();
        const [item] = part(wrapper.element, "tooltip-item");
        expect(
            [...(item?.children ?? [])].map((child) => [
                child.getAttribute("data-charts-part"),
                child.getAttribute("data-field"),
                child.textContent,
            ]),
        ).toEqual([
            ["tooltip-marker", null, ""],
            ["tooltip-label", null, "high"],
            ["tooltip-value", null, "11"],
            ["tooltip-value", "base", "3"],
        ]);
        wrapper.unmount();
    });
});

describe("a range area", () => {
    it("draws its lower edge with Chart.Line edge=base", async () => {
        const into: Into = { current: null };
        const wrapper = mount(
            () =>
                h(Chart.Root, { rows: DAYS, series: AREA, host: HOST }, () => [
                    h(Chart.Plot, null, () => [
                        h(Chart.Series, null, {
                            default: () => [
                                h(Chart.Area),
                                h(Chart.Line),
                                h(Chart.Line, { edge: "base" }),
                            ],
                        }),
                    ]),
                    h(Capture, { into }),
                ]),
            { attachTo: document.body },
        );
        await nextTick();
        const series = into.current?.engine.get("view").series[0];
        const [top, base] = part(wrapper.element, "line");
        expect(top?.getAttribute("d")).toBe(series?.line);
        expect(top?.hasAttribute("data-edge")).toBe(false);
        expect(base?.getAttribute("d")).toBe(series?.baseLine);
        expect(base?.getAttribute("data-edge")).toBe("base");
        wrapper.unmount();
    });

    it("its data table has a column for its values and one for its base, sortable by either", async () => {
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    { rows: DAYS, series: AREA, host: HOST, format: FORMAT },
                    () => [h(Chart.DataTable, { rowHeight: 20 })],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const headers = () => part(wrapper.element, "data-table-header");
        expect(
            headers().map((header) => [
                header.getAttribute("data-series-id"),
                header.getAttribute("data-field"),
                header.textContent,
            ]),
        ).toEqual([
            [null, null, "day"],
            ["high", null, "high"],
            ["high", "base", "base"],
        ]);
        const cells = () =>
            part(wrapper.element, "data-table-cell").map((cell) => [
                cell.getAttribute("data-field"),
                cell.textContent,
            ]);
        expect(cells().slice(0, 2)).toEqual([
            [null, "9"],
            ["base", "2"],
        ]);
        const sort = headers()[2]?.querySelector(
            '[data-charts-part="data-table-sort"]',
        ) as HTMLElement;
        expect(sort.getAttribute("data-field")).toBe("base");
        sort.click();
        await nextTick();
        expect(headers()[2]?.getAttribute("aria-sort")).toBe("ascending");
        expect(headers()[1]?.hasAttribute("aria-sort")).toBe(false);
        expect(cells().map(([, text]) => text)).toEqual([
            "7",
            "1",
            "9",
            "2",
            "11",
            "3",
        ]);
        wrapper.unmount();
    });
});
