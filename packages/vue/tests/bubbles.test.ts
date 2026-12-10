// Bubbles in the Vue parts, as packages/react's tests/bubbles.test.tsx checks them: `Chart.Point`
// takes a sized scatter's radius from its datum, and `Chart.FocusIndicator` circles a focused
// bubble at its radius.
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h, nextTick, type VNodeChild } from "vue";
import { Chart, type ChartPointDatum, type SeriesSpec } from "../src/index.ts";
import { fakeHost } from "./fixtures/chart.ts";

const HOST = fakeHost();

const COUNTRIES = [
    { income: 1, life: 60, people: 400 },
    { income: 4, life: 70, people: 100 },
    { income: 9, life: 80, people: 0 },
];
const BUBBLES: readonly SeriesSpec[] = [
    { kind: "scatter", x: "income", y: "life", size: "people" },
];

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

const key = (element: Element, name: string) =>
    element.dispatchEvent(
        new KeyboardEvent("keydown", {
            key: name,
            bubbles: true,
            cancelable: true,
        }),
    );

async function chart(plot: () => VNodeChild[]) {
    const wrapper = mount(
        () =>
            h(
                Chart.Root,
                { rows: COUNTRIES, series: BUBBLES, host: HOST },
                () => [h(Chart.Plot, { "aria-label": "Countries" }, plot)],
            ),
        { attachTo: document.body },
    );
    await nextTick();
    return wrapper;
}

describe("a bubble series' parts", () => {
    it("Chart.Point draws each bubble at its own radius, none for a size of 0; the app's r wins", async () => {
        const wrapper = await chart(() => [
            h(Chart.Series, null, { default: () => [h(Chart.Points)] }),
        ]);
        expect(
            part(wrapper.element, "point").map((point) =>
                point.getAttribute("r"),
            ),
        ).toEqual(["24", "13"]);
        wrapper.unmount();
        const own = await chart(() => [
            h(Chart.Series, null, {
                default: () => [
                    h(Chart.Points, null, {
                        default: ({ point }: { point: ChartPointDatum }) =>
                            h(Chart.Point, { point, r: (point.r ?? 0) / 2 }),
                    }),
                ],
            }),
        ]);
        expect(
            part(own.element, "point").map((point) => point.getAttribute("r")),
        ).toEqual(["12", "6.5"]);
        own.unmount();
    });

    it("Chart.FocusIndicator circles a focused bubble at its radius", async () => {
        const wrapper = await chart(() => [h(Chart.FocusIndicator)]);
        const plot = part(wrapper.element, "plot")[0] as SVGSVGElement;
        plot.focus();
        await nextTick();
        key(plot, "ArrowRight");
        await nextTick();
        key(plot, "Enter");
        await nextTick();
        const ring = part(wrapper.element, "focus-indicator")[0];
        expect(ring?.getAttribute("data-level")).toBe("point");
        expect(ring?.getAttribute("r")).toBe("24");
        wrapper.unmount();
    });
});
