// The keyboard and screen reader parts in Vue (packages/react's tests/a11y.test.tsx): the plot is
// one tab stop, the focus indicator follows the keyboard, the legend marks the focused series, the
// live region holds only the app's text (throttled), and axe finds nothing on a basic chart.
import { mount } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { h, nextTick } from "vue";
import {
    type AnnounceFormatter,
    Chart,
    type ChartContextValue,
    type ChartEngineOptions,
} from "../src/index.ts";
import { Capture, createData, fakeHost, LINES } from "./fixtures/chart.ts";

afterEach(() => {
    vi.useRealTimers();
});

const format: AnnounceFormatter = (announcement) =>
    announcement.kind === "focus"
        ? `point ${announcement.position} of ${announcement.count}`
        : announcement.kind === "series"
          ? `series ${announcement.seriesId}, ${announcement.position} of ${announcement.count}, ${announcement.points} points`
          : `[${announcement.kind}]`;

function a11yChart(
    options: {
        into?: { current: ChartContextValue | null };
        format?: AnnounceFormatter;
        throttleMs?: number;
        data?: ReturnType<typeof createData>;
        announceData?: number | false;
        role?: string;
        root?: Record<string, unknown>;
        children?: () => unknown[];
    } = {},
) {
    return mount(
        () =>
            h(
                Chart.Root,
                {
                    document: LINES,
                    data: options.data ?? createData(),
                    announceData: options.announceData,
                    host: fakeHost(),
                    insets: { start: 40, bottom: 20 },
                    ...options.root,
                },
                () => [
                    h(
                        Chart.Plot,
                        { "aria-label": "Temperature", role: options.role },
                        () => [h(Chart.FocusIndicator, { class: "ring" })],
                    ),
                    ...(options.children?.() ?? []),
                    h(Chart.LiveRegion, {
                        class: "sr-only",
                        format: options.format ?? format,
                        throttleMs: options.throttleMs,
                    }),
                    options.into ? h(Capture, { into: options.into }) : null,
                ],
            ),
        { attachTo: document.body },
    );
}

const plotOf = (container: Element) =>
    container.querySelector('[data-charts-part="plot"]') as SVGSVGElement;
const regionOf = (container: Element) =>
    container.querySelector('[data-charts-part="live-region"]') as HTMLElement;
const indicatorOf = (container: Element) =>
    container.querySelector('[data-charts-part="focus-indicator"]');

function key(element: Element, name: string): boolean {
    return element.dispatchEvent(
        new KeyboardEvent("keydown", {
            key: name,
            bubbles: true,
            cancelable: true,
        }),
    );
}

describe("Chart.Plot with the keyboard", () => {
    it("is one tab stop, a group named by the app; the app's role wins", async () => {
        const wrapper = a11yChart();
        await nextTick();
        const plot = plotOf(wrapper.element);
        expect(plot.getAttribute("tabindex")).toBe("0");
        expect(plot.getAttribute("role")).toBe("group");
        expect(plot.getAttribute("aria-label")).toBe("Temperature");
        const other = a11yChart({ role: "application" });
        await nextTick();
        expect(plotOf(other.element).getAttribute("role")).toBe("application");
    });

    it("shows the focus indicator on the series, then on the point, as the keys drill in", async () => {
        const wrapper = a11yChart();
        await nextTick();
        const container = wrapper.element;
        const plot = plotOf(container);
        plot.focus();
        await nextTick();
        expect(plot.hasAttribute("data-focused")).toBe(true);
        expect(plot.getAttribute("data-focus-level")).toBe("chart");
        expect(indicatorOf(container)).toBeNull();
        key(plot, "ArrowRight");
        await nextTick();
        expect(plot.hasAttribute("data-focus-visible")).toBe(true);
        expect(plot.getAttribute("data-focus-level")).toBe("series");
        const box = indicatorOf(container);
        expect(box?.tagName).toBe("rect");
        expect(box?.getAttribute("data-level")).toBe("series");
        expect(box?.getAttribute("data-series-id")).toBe("a");
        expect(box?.getAttribute("data-series-index")).toBe("1");
        expect(box?.hasAttribute("data-index")).toBe(false);
        expect(Number(box?.getAttribute("width"))).toBeGreaterThan(0);
        expect(box?.getAttribute("class")).toBe("ring");
        expect(box?.getAttribute("pointer-events")).toBe("none");
        key(plot, "Enter");
        await nextTick();
        expect(plot.getAttribute("data-focus-level")).toBe("point");
        const indicator = indicatorOf(container);
        expect(indicator?.tagName).toBe("circle");
        expect(indicator?.getAttribute("data-level")).toBe("point");
        expect(indicator?.getAttribute("data-index")).toBe("0");
        expect(indicator?.getAttribute("r")).toBe("5");
        key(plot, "ArrowRight");
        await nextTick();
        expect(indicatorOf(container)?.getAttribute("data-index")).toBe("1");
        plot.blur();
        await nextTick();
        expect(indicatorOf(container)).toBeNull();
        // the focus is the model's: it is still there when the plot gets the keyboard back
        expect(plot.getAttribute("data-focus-level")).toBe("point");
    });

    it("marks the legend item of the focused series, and the legend is a group", async () => {
        const wrapper = a11yChart({
            children: () => [h(Chart.Legend, { "aria-label": "Series" })],
        });
        await nextTick();
        const container = wrapper.element;
        expect(
            container
                .querySelector('[data-charts-part="legend"]')
                ?.getAttribute("role"),
        ).toBe("group");
        const item = (id: string) =>
            container.querySelector(
                `[data-charts-part="legend-item"][data-series-id="${id}"]`,
            );
        const plot = plotOf(container);
        plot.focus();
        key(plot, "ArrowDown");
        key(plot, "ArrowDown");
        await nextTick();
        expect(item("b")?.hasAttribute("data-focused")).toBe(true);
        expect(item("a")?.hasAttribute("data-focused")).toBe(false);
        key(plot, "Enter");
        await nextTick();
        expect(item("b")?.hasAttribute("data-focused")).toBe(false);
    });

    it("navigates as the root is told: wrapping, remembering, with the app's keys", async () => {
        const into = { current: null as ChartContextValue | null };
        const moves: string[] = [];
        const keymap: ChartEngineOptions["keymap"] = (defaults) => [
            { key: "j", action: "command", command: { command: "focus.in" } },
            ...defaults,
        ];
        const wrapper = a11yChart({
            into,
            root: {
                navigation: { wrap: true, remember: true },
                keymap,
                onFocusChange: (focus: { level: string }) =>
                    moves.push(focus.level),
            },
        });
        await nextTick();
        const plot = plotOf(wrapper.element);
        const model = into.current?.model;
        plot.focus();
        key(plot, "ArrowLeft");
        expect(model?.get("focus")).toMatchObject({ level: "series" });
        expect(model?.get("focus")).not.toMatchObject({ seriesId: "a" });
        for (const name of ["Home", "j", "ArrowRight", "Escape", "Enter"]) {
            key(plot, name);
        }
        expect(model?.get("focus")).toEqual({
            level: "point",
            seriesId: "a",
            index: 1,
        });
        expect(moves).toEqual([
            "series",
            "series",
            "point",
            "point",
            "series",
            "point",
        ]);
    });
});

describe("Chart.LiveRegion", () => {
    it("is a polite, atomic status holding only the app's text", async () => {
        const wrapper = a11yChart({ throttleMs: 0 });
        await nextTick();
        const region = regionOf(wrapper.element);
        expect(region.getAttribute("role")).toBe("status");
        expect(region.getAttribute("aria-live")).toBe("polite");
        expect(region.getAttribute("aria-atomic")).toBe("true");
        expect(region.getAttribute("class")).toBe("sr-only");
        expect(region.textContent).toBe("");
        const plot = plotOf(wrapper.element);
        plot.focus();
        key(plot, "ArrowRight");
        await nextTick();
        expect(region.textContent).toBe("series a, 1 of 2, 1000 points");
        key(plot, "Enter");
        await nextTick();
        expect(region.textContent).toBe("point 1 of 1000");
        key(plot, "Enter");
        await nextTick();
        expect(region.textContent).toBe("[selection]");
    });

    it("says a repeated sentence again", async () => {
        const wrapper = a11yChart({ throttleMs: 0, format: () => "same" });
        await nextTick();
        const region = regionOf(wrapper.element);
        const plot = plotOf(wrapper.element);
        plot.focus();
        key(plot, "ArrowRight");
        await nextTick();
        expect(region.textContent).toBe("same");
        key(plot, "ArrowRight");
        await nextTick();
        // a trailing no-break space, as in React: a plain one is whitespace a reader may drop
        expect(region.textContent).toBe("same\u00a0");
    });

    it("the root renders one of its own for `announce`, hidden from sight only", async () => {
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    {
                        document: LINES,
                        data: createData(),
                        host: fakeHost(),
                        announce: format,
                    },
                    () => [h(Chart.Plot, { "aria-label": "Temperature" })],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const region = regionOf(wrapper.element);
        expect(region.getAttribute("role")).toBe("status");
        expect(region.style.position).toBe("absolute");
        expect(region.style.overflow).toBe("hidden");
        const plot = plotOf(wrapper.element);
        plot.focus();
        key(plot, "ArrowRight");
        await vi.waitFor(() =>
            expect(region.textContent).toBe("series a, 1 of 2, 1000 points"),
        );
        wrapper.unmount();
        const bare = mount(
            () =>
                h(
                    Chart.Root,
                    { document: LINES, data: createData(), host: fakeHost() },
                    () => [h(Chart.Plot, { "aria-label": "Temperature" })],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        expect(regionOf(bare.element)).toBeNull();
    });

    it("throttles a burst: the first at once, the last when it settles", async () => {
        vi.useFakeTimers();
        const into = { current: null as ChartContextValue | null };
        const wrapper = a11yChart({ throttleMs: 300, into });
        await nextTick();
        const plot = plotOf(wrapper.element);
        const region = regionOf(wrapper.element);
        plot.focus();
        into.current?.model.run("series.focus", { seriesId: "a" });
        vi.advanceTimersByTime(300);
        key(plot, "Enter");
        vi.advanceTimersByTime(300);
        await nextTick();
        expect(region.textContent).toBe("point 1 of 1000");
        vi.advanceTimersByTime(300);
        key(plot, "ArrowRight");
        await nextTick();
        expect(region.textContent).toBe("point 2 of 1000");
        for (let i = 0; i < 5; i++) key(plot, "ArrowRight");
        await nextTick();
        expect(region.textContent).toBe("point 2 of 1000");
        vi.advanceTimersByTime(300);
        await nextTick();
        expect(region.textContent).toBe("point 7 of 1000");
    });

    it("hands appended data to the formatter as a record, and not at all when turned off", async () => {
        const data = createData();
        const last = data.get("a")?.x.at(-1) ?? 0;
        const wrapper = a11yChart({
            data,
            throttleMs: 0,
            format: (announcement) =>
                announcement.kind === "data"
                    ? `${announcement.series[0]?.appended} new`
                    : "",
        });
        await nextTick();
        data.append("a", { x: [last + 1, last + 2], y: [1, 2] });
        await nextTick();
        expect(regionOf(wrapper.element).textContent).toBe("2 new");
        wrapper.unmount();
        const quiet = a11yChart({ data, throttleMs: 0, announceData: false });
        await nextTick();
        data.append("a", { x: [last + 3], y: [3] });
        await nextTick();
        expect(regionOf(quiet.element).textContent).toBe("");
    });
});

describe("axe", () => {
    it("finds no violation on a basic chart with its legend, tooltip and live region", async () => {
        const into = { current: null as ChartContextValue | null };
        const wrapper = a11yChart({
            into,
            children: () => [
                h(
                    Chart.Legend,
                    { "aria-label": "Series" },
                    {
                        default: ({ series }: { series: { id: string } }) => [
                            h(Chart.LegendItem, { seriesId: series.id }, () => [
                                `Series ${series.id}`,
                            ]),
                        ],
                    },
                ),
                h(Chart.Tooltip),
            ],
        });
        await nextTick();
        into.current?.engine.run("hover-at", { x: 500, y: 190 });
        await nextTick();
        const results = await axe.run(wrapper.element, {
            // jsdom lays nothing out: what needs a layout is checked in the browser
            rules: { "color-contrast": { enabled: false } },
        });
        expect(results.violations.map((violation) => violation.id)).toEqual([]);
    });
});
