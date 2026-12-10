// The lower layer: the composables give the app's own elements what the parts read, as computeds
// that follow the chart (packages/react's hooks, in Vue's form: `{ state, props }` and refs).
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { defineComponent, h, nextTick } from "vue";
import {
    Chart,
    type ChartContextValue,
    useChart,
    useChartAxis,
    useChartBrush,
    useChartEmpty,
    useChartFormat,
    useChartGesture,
    useChartHover,
    useChartHoverPoints,
    useChartLayout,
    useChartLegendItem,
    useChartSeries,
    useChartSummary,
    useChartView,
} from "../src/index.ts";
import { createData, fakeHost, LINES } from "./fixtures/chart.ts";

function within(setup: () => () => unknown, plot: () => unknown[] = () => []) {
    const Probe = defineComponent({ setup: setup as never });
    return mount(
        () =>
            h(
                Chart.Root,
                { document: LINES, data: createData(), host: fakeHost() },
                () => [h(Chart.Plot, null, () => plot()), h(Probe)],
            ),
        { attachTo: document.body },
    );
}

describe("the composables", () => {
    it("give the chart's state as computeds that follow it", async () => {
        let chart: ChartContextValue | undefined;
        const read: Record<string, unknown> = {};
        within(() => {
            chart = useChart();
            const axis = useChartAxis("x");
            const hover = useChartHover();
            const points = useChartHoverPoints();
            const view = useChartView();
            const layout = useChartLayout();
            const summary = useChartSummary();
            const brush = useChartBrush();
            const empty = useChartEmpty();
            const gesture = useChartGesture();
            const format = useChartFormat();
            return () => {
                read.axis = axis.state.value;
                read.axisProps = axis.props.value;
                read.hover = hover.value;
                read.points = points.value;
                read.view = view.value;
                read.layout = layout.value;
                read.summary = summary.value;
                read.brush = brush.value;
                read.empty = empty.value;
                read.gesture = gesture.value;
                read.format = format.value;
                return null;
            };
        });
        await nextTick();
        expect(read.axis).toMatchObject({
            axisId: "x",
            dimension: "x",
            edge: "bottom",
            zoomed: false,
        });
        expect(read.axisProps).toEqual({
            "data-axis-id": "x",
            "data-dimension": "x",
            "data-edge": "bottom",
        });
        expect(read.hover).toBeNull();
        expect(read.points).toEqual([]);
        expect((read.view as { series: unknown[] }).series).toHaveLength(2);
        expect(read.layout).toBeUndefined();
        expect((read.summary as { series: unknown[] }).series).toHaveLength(2);
        expect(read.brush).toBeNull();
        expect(read.empty).toBe(false);
        expect(read.gesture).toEqual({
            panning: false,
            brushing: false,
            zooming: false,
            pressing: false,
        });
        expect(read.format).toBeUndefined();
        chart?.engine.run("hover-at", { x: 500, y: 190 });
        chart?.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        chart?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await nextTick();
        expect(read.hover).not.toBeNull();
        expect((read.points as unknown[]).length).toBe(2);
        expect(read.brush).not.toBeNull();
        expect(read.axis).toMatchObject({ zoomed: true });
        expect(read.axisProps).toMatchObject({ "data-zoomed": "" });
    });

    it("useChartSeries and useChartLegendItem give the state and the props of the app's own element", async () => {
        const wrapper = within(
            () => {
                const item = useChartLegendItem("b");
                return () =>
                    h("button", {
                        ...item.props.value,
                        "data-id": item.state.value.seriesId,
                    });
            },
            () => [
                h(Chart.Series, null, {
                    default: () => [
                        h(
                            defineComponent({
                                setup() {
                                    const series = useChartSeries();
                                    return () =>
                                        h("path", {
                                            ...series.props.value,
                                            "data-index-state": String(
                                                series.state.value.seriesIndex,
                                            ),
                                        });
                                },
                            }),
                        ),
                    ],
                }),
            ],
        );
        await nextTick();
        const paths = wrapper.element.querySelectorAll(
            "path[data-index-state]",
        );
        expect(
            [...paths].map((path) => path.getAttribute("data-series-id")),
        ).toEqual(["a", "b"]);
        expect(paths[1]?.getAttribute("data-index-state")).toBe("2");
        const button = wrapper.element.querySelector(
            "button[data-id]",
        ) as HTMLButtonElement;
        expect(button.getAttribute("data-charts-part")).toBe("legend-item");
        expect(button.getAttribute("aria-pressed")).toBe("true");
        button.click();
        await nextTick();
        expect(button.getAttribute("aria-pressed")).toBe("false");
        expect(button.hasAttribute("data-hidden")).toBe(true);
        expect(
            wrapper.element.querySelectorAll("path[data-index-state]"),
        ).toHaveLength(1);
    });

    it("throw outside Chart.Root: a wiring mistake", () => {
        const warn = console.warn;
        console.warn = () => {};
        expect(() =>
            mount(
                defineComponent({
                    setup() {
                        useChartHover();
                        return () => null;
                    },
                }),
            ),
        ).toThrow(/inside <Chart.Root>/);
        console.warn = warn;
    });
});
