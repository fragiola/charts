// The root, the plot and the series layer (packages/react's tests/chart.test.tsx in Vue terms).
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h, nextTick, shallowRef } from "vue";
import { Chart, type ChartContextValue } from "../src/index.ts";
import { Capture, createData, fakeHost, LINES } from "./fixtures/chart.ts";

function lineChart(
    into: { current: ChartContextValue | null } = { current: null },
    children: () => unknown[] = () => [],
) {
    return mount(
        () =>
            h(
                Chart.Root,
                {
                    document: LINES,
                    data: createData(),
                    host: fakeHost(),
                    insets: { start: 40, bottom: 20 },
                },
                () => [
                    h(Chart.Plot, null, () => [
                        h(Chart.Series, null, {
                            default: () => [h(Chart.Line)],
                        }),
                        ...children(),
                    ]),
                    h(Capture, { into }),
                ],
            ),
        { attachTo: document.body },
    );
}

describe("Chart.Root, Chart.Plot, Chart.Series", () => {
    it("draws each visible series as a path from the engine's view", async () => {
        const wrapper = lineChart();
        await nextTick();
        const root = wrapper.element as HTMLElement;
        expect(root.getAttribute("data-charts-part")).toBe("root");
        expect(
            root.querySelector('svg[data-charts-part="plot"]'),
        ).not.toBeNull();
        const groups = root.querySelectorAll('g[data-charts-part="series"]');
        expect(
            [...groups].map((g) => g.getAttribute("data-series-id")),
        ).toEqual(["a", "b"]);
        expect(
            [...groups].map((g) => g.getAttribute("data-series-index")),
        ).toEqual(["1", "2"]);
        const paths = root.querySelectorAll('path[data-charts-part="line"]');
        expect(paths).toHaveLength(2);
        for (const path of paths) expect(path.getAttribute("d")).toMatch(/^M/);
    });

    it("clips the series to the plot", async () => {
        const wrapper = lineChart();
        await nextTick();
        const root = wrapper.element;
        const layer = root.querySelector('[data-charts-part="series-layer"]');
        const clip = root.querySelector('[data-charts-part="plot-clip"]');
        expect(layer?.getAttribute("clip-path")).toBe(`url(#${clip?.id})`);
        const rect = root.querySelector('[data-charts-part="plot-clip-rect"]');
        expect(rect?.getAttribute("x")).toBe("40");
        expect(rect?.getAttribute("width")).toBe("960");
        expect(rect?.getAttribute("height")).toBe("380");
    });

    it("renders the paths again on a zoom, and marks the root and the plot zoomed", async () => {
        const into = { current: null as ChartContextValue | null };
        const wrapper = lineChart(into);
        await nextTick();
        const root = wrapper.element;
        const before = root
            .querySelector('[data-charts-part="line"]')
            ?.getAttribute("d");
        into.current?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await nextTick();
        expect(
            root.querySelector('[data-charts-part="line"]')?.getAttribute("d"),
        ).not.toBe(before);
        expect(root.hasAttribute("data-zoomed")).toBe(true);
        expect(
            root
                .querySelector('[data-charts-part="plot"]')
                ?.hasAttribute("data-zoomed"),
        ).toBe(true);
    });

    it("zooms on a wheel over the plot (the engine's gesture, committed on the host's frame)", async () => {
        const frames: ((time: number) => void)[] = [];
        const host = {
            ...fakeHost(),
            requestFrame: (callback: (time: number) => void) =>
                frames.push(callback),
        };
        const into = { current: null as ChartContextValue | null };
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    { document: LINES, data: createData(), host },
                    () => [h(Chart.Plot), h(Capture, { into })],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const svg = wrapper.element.querySelector(
            '[data-charts-part="plot"]',
        ) as Element;
        svg.dispatchEvent(
            new WheelEvent("wheel", {
                deltaY: -200,
                clientX: 500,
                clientY: 200,
                bubbles: true,
                cancelable: true,
            }),
        );
        for (const frame of frames.splice(0)) frame(0);
        expect(Object.keys(into.current?.model.get("viewport") ?? {})).toEqual([
            "x",
        ]);
    });

    it("attaches the plot once, and follows another engine without remounting", async () => {
        const into = { current: null as ChartContextValue | null };
        const zoomAxisId = shallowRef<string | undefined>(undefined);
        // one data store for the chart's life: another one would be another chart
        const data = createData();
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    {
                        document: LINES,
                        data,
                        host: fakeHost(),
                        zoomAxisId: zoomAxisId.value,
                    },
                    () => [h(Chart.Plot), h(Capture, { into })],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const plot = wrapper.element.querySelector('[data-charts-part="plot"]');
        const model = into.current?.model;
        const engine = into.current?.engine;
        zoomAxisId.value = "y";
        await nextTick();
        // a gesture option is a new engine over the same model, on the same element
        expect(into.current?.model).toBe(model);
        expect(into.current?.engine).not.toBe(engine);
        expect(wrapper.element.querySelector('[data-charts-part="plot"]')).toBe(
            plot,
        );
    });
});
