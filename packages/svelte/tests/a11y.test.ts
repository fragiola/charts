// The keyboard and screen reader parts in Svelte (packages/vue's tests/a11y.test.ts, itself
// packages/react's tests/a11y.test.tsx): the plot is one tab stop, the focus indicator follows the
// keyboard, the legend marks the focused series and says which are shown, the live region holds
// only the app's text (throttled), and axe finds nothing on a basic chart.
import { render } from "@testing-library/svelte";
import axe from "axe-core";
import { tick } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
    AnnounceFormatter,
    ChartContextValue,
    ChartEngineOptions,
} from "../src/index.js";
import A11yChart from "./fixtures/a11y-chart.svelte";
import { createData } from "./fixtures/chart.js";

afterEach(() => {
    vi.useRealTimers();
});

const format: AnnounceFormatter = (announcement) =>
    announcement.kind === "focus"
        ? `point ${announcement.position} of ${announcement.count}`
        : announcement.kind === "series"
          ? `series ${announcement.seriesId}, ${announcement.position} of ${announcement.count}, ${announcement.points} points`
          : `[${announcement.kind}]`;

type Props = Parameters<typeof render<typeof A11yChart>>[1];

function draw(props: Props & object = {}) {
    let chart: ChartContextValue | undefined;
    const result = render(A11yChart, {
        format,
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    });
    return {
        ...result,
        chart: () => {
            if (!chart) throw new Error("no chart");
            return chart;
        },
    };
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
        const { container } = draw();
        await tick();
        const plot = plotOf(container);
        expect(plot.getAttribute("tabindex")).toBe("0");
        expect(plot.getAttribute("role")).toBe("group");
        expect(plot.getAttribute("aria-label")).toBe("Temperature");
        const other = draw({ role: "application" });
        await tick();
        expect(plotOf(other.container).getAttribute("role")).toBe(
            "application",
        );
    });

    it("shows the focus indicator on the series, then on the point, as the keys drill in", async () => {
        const { container } = draw();
        await tick();
        const plot = plotOf(container);
        plot.focus();
        await tick();
        expect(plot.hasAttribute("data-focused")).toBe(true);
        expect(plot.getAttribute("data-focus-level")).toBe("chart");
        expect(indicatorOf(container)).toBeNull();
        key(plot, "ArrowRight");
        await tick();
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
        await tick();
        expect(plot.getAttribute("data-focus-level")).toBe("point");
        const indicator = indicatorOf(container);
        expect(indicator?.tagName).toBe("circle");
        expect(indicator?.getAttribute("data-level")).toBe("point");
        expect(indicator?.getAttribute("data-index")).toBe("0");
        expect(indicator?.getAttribute("r")).toBe("5");
        key(plot, "ArrowRight");
        await tick();
        expect(indicatorOf(container)?.getAttribute("data-index")).toBe("1");
        key(plot, "End");
        await tick();
        expect(indicatorOf(container)?.getAttribute("data-index")).toBe("999");
        key(plot, "Home");
        await tick();
        expect(indicatorOf(container)?.getAttribute("data-index")).toBe("0");
        plot.blur();
        await tick();
        expect(indicatorOf(container)).toBeNull();
        // the focus is the model's: it is still there when the plot gets the keyboard back
        expect(plot.getAttribute("data-focus-level")).toBe("point");
    });

    it("selects with Enter on a point, zooms with + and -, and Escape climbs back out", async () => {
        const { container, chart } = draw();
        await tick();
        const plot = plotOf(container);
        plot.focus();
        key(plot, "ArrowRight");
        key(plot, "Enter");
        key(plot, "Enter");
        await tick();
        expect(chart().model.get("selection")).toEqual([
            { seriesId: "a", index: 0 },
        ]);
        expect(
            container
                .querySelector('[data-charts-part="root"]')
                ?.hasAttribute("data-zoomed"),
        ).toBe(false);
        // the keys handled by the chart are its own: their default is prevented
        expect(key(plot, "+")).toBe(false);
        await tick();
        expect(Object.keys(chart().model.get("viewport"))).not.toHaveLength(0);
        expect(
            container
                .querySelector('[data-charts-part="root"]')
                ?.hasAttribute("data-zoomed"),
        ).toBe(true);
        key(plot, "-");
        key(plot, "Escape");
        await tick();
        expect(plot.getAttribute("data-focus-level")).toBe("series");
        // a key the chart does not handle goes on
        expect(key(plot, "q")).toBe(true);
    });

    it("marks the legend item of the focused series, and presses the shown ones", async () => {
        const { container } = draw({ legend: true });
        await tick();
        expect(
            container
                .querySelector('[data-charts-part="legend"]')
                ?.getAttribute("role"),
        ).toBe("group");
        const item = (id: string) =>
            container.querySelector(
                `[data-charts-part="legend-item"][data-series-id="${id}"]`,
            ) as HTMLButtonElement;
        expect(item("a").getAttribute("aria-pressed")).toBe("true");
        expect(item("a").textContent).toBe("Series a");
        const plot = plotOf(container);
        plot.focus();
        key(plot, "ArrowDown");
        key(plot, "ArrowDown");
        await tick();
        expect(item("b").hasAttribute("data-focused")).toBe(true);
        expect(item("a").hasAttribute("data-focused")).toBe(false);
        key(plot, "Enter");
        await tick();
        expect(item("b").hasAttribute("data-focused")).toBe(false);
        item("a").click();
        await tick();
        expect(item("a").getAttribute("aria-pressed")).toBe("false");
        expect(item("a").hasAttribute("data-hidden")).toBe(true);
    });

    it("navigates as the root is told: wrapping, remembering, with the app's keys", async () => {
        const moves: string[] = [];
        const keymap: ChartEngineOptions["keymap"] = (defaults) => [
            { key: "j", action: "command", command: { command: "focus.in" } },
            ...defaults,
        ];
        const { container, chart } = draw({
            navigation: { wrap: true, remember: true },
            keymap,
            onfocuschange: (focus) => {
                moves.push(focus.level);
            },
        });
        await tick();
        const plot = plotOf(container);
        const model = chart().model;
        plot.focus();
        key(plot, "ArrowLeft");
        expect(model.get("focus")).toMatchObject({ level: "series" });
        expect(model.get("focus")).not.toMatchObject({ seriesId: "a" });
        for (const name of ["Home", "j", "ArrowRight", "Escape", "Enter"]) {
            key(plot, name);
        }
        expect(model.get("focus")).toEqual({
            level: "point",
            seriesId: "a",
            index: 1,
        });
        await tick();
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
        const { container } = draw({ throttleMs: 0 });
        await tick();
        const region = regionOf(container);
        expect(region.getAttribute("role")).toBe("status");
        expect(region.getAttribute("aria-live")).toBe("polite");
        expect(region.getAttribute("aria-atomic")).toBe("true");
        expect(region.getAttribute("class")).toBe("sr-only");
        expect(region.textContent).toBe("");
        const plot = plotOf(container);
        plot.focus();
        key(plot, "ArrowRight");
        await tick();
        expect(region.textContent).toBe("series a, 1 of 2, 1000 points");
        key(plot, "Enter");
        await tick();
        expect(region.textContent).toBe("point 1 of 1000");
        key(plot, "Enter");
        await tick();
        expect(region.textContent).toBe("[selection]");
    });

    it("says a repeated sentence again", async () => {
        const { container } = draw({ throttleMs: 0, format: () => "same" });
        await tick();
        const region = regionOf(container);
        const plot = plotOf(container);
        plot.focus();
        key(plot, "ArrowRight");
        await tick();
        expect(region.textContent).toBe("same");
        key(plot, "ArrowRight");
        await tick();
        // a trailing no-break space, as in React: a plain one is whitespace a reader may drop
        expect(region.textContent).toBe("same ");
    });

    it("the root renders one of its own for `announce`, hidden from sight only", async () => {
        const { container, unmount } = draw({
            format: undefined,
            announce: format,
        });
        await tick();
        const region = regionOf(container);
        expect(region.getAttribute("role")).toBe("status");
        expect(region.style.position).toBe("absolute");
        expect(region.style.overflow).toBe("hidden");
        const plot = plotOf(container);
        plot.focus();
        key(plot, "ArrowRight");
        await vi.waitFor(() =>
            expect(region.textContent).toBe("series a, 1 of 2, 1000 points"),
        );
        unmount();
        const bare = draw({ format: undefined });
        await tick();
        expect(regionOf(bare.container)).toBeNull();
    });

    it("throttles a burst: the first at once, the last when it settles", async () => {
        vi.useFakeTimers();
        const { container, chart } = draw({ throttleMs: 300 });
        await tick();
        const plot = plotOf(container);
        const region = regionOf(container);
        plot.focus();
        chart().model.run("series.focus", { seriesId: "a" });
        vi.advanceTimersByTime(300);
        key(plot, "Enter");
        vi.advanceTimersByTime(300);
        await tick();
        expect(region.textContent).toBe("point 1 of 1000");
        vi.advanceTimersByTime(300);
        key(plot, "ArrowRight");
        await tick();
        expect(region.textContent).toBe("point 2 of 1000");
        for (let i = 0; i < 5; i++) key(plot, "ArrowRight");
        await tick();
        expect(region.textContent).toBe("point 2 of 1000");
        vi.advanceTimersByTime(300);
        await tick();
        expect(region.textContent).toBe("point 7 of 1000");
    });

    it("hands appended data to the formatter as a record, and not at all when turned off", async () => {
        const data = createData();
        const last = data.get("a")?.x.at(-1) ?? 0;
        const { container, unmount } = draw({
            data,
            throttleMs: 0,
            format: (announcement) =>
                announcement.kind === "data"
                    ? `${announcement.series[0]?.appended} new`
                    : "",
        });
        await tick();
        data.append("a", { x: [last + 1, last + 2], y: [1, 2] });
        await tick();
        expect(regionOf(container).textContent).toBe("2 new");
        unmount();
        const quiet = draw({ data, throttleMs: 0, announceData: false });
        await tick();
        data.append("a", { x: [last + 3], y: [3] });
        await tick();
        expect(regionOf(quiet.container).textContent).toBe("");
    });
});

describe("axe", () => {
    it("finds no violation on a basic chart with its legend, tooltip and live region", async () => {
        const { container, chart } = draw({ legend: true });
        await tick();
        chart().engine.run("hover-at", { x: 500, y: 190 });
        await tick();
        const results = await axe.run(container, {
            // jsdom lays nothing out: what needs a layout is checked in the browser
            rules: { "color-contrast": { enabled: false } },
        });
        expect(results.violations.map((violation) => violation.id)).toEqual([]);
    });
});
