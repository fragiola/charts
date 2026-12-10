// The keyboard and screen reader parts in Angular (packages/react's tests/a11y.test.tsx,
// packages/vue's tests/a11y.test.ts): the plot is one tab stop, the focus indicator follows the
// keyboard, the legend marks the focused series, the live region holds only the app's text
// (throttled), and axe finds nothing on a basic chart.
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnnounceFormatter, ChartEngineOptions } from "../src/index.ts";
import { createData, fakeHost, LINES } from "./fixtures/chart.ts";
import { hostOf } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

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
        format?: AnnounceFormatter;
        throttleMs?: number;
        data?: ReturnType<typeof createData>;
        announceData?: number | false;
        role?: string;
        root?: string;
        fields?: Record<string, unknown>;
        children?: string;
    } = {},
) {
    return render(
        hostOf(
            `<div chartRoot [document]="lines" [data]="data" [host]="host" [insets]="insets"
                [announceData]="announceData" [chartRef]="capture" ${options.root ?? ""}>
                <svg chartPlot aria-label="Temperature" ${options.role ? `role="${options.role}"` : ""}>
                    <svg:rect chartFocusIndicator class="ring" />
                    <svg:circle chartFocusIndicator class="ring" />
                </svg>
                ${options.children ?? ""}
                <div chartLiveRegion class="sr-only" [format]="format" [throttleMs]="throttleMs"></div>
            </div>`,
            {
                lines: LINES,
                data: options.data ?? createData(),
                host: fakeHost(),
                insets: { start: 40, bottom: 20 },
                announceData: options.announceData,
                format: options.format ?? format,
                throttleMs: options.throttleMs,
                ...options.fields,
            },
        ),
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

describe("[chartPlot] with the keyboard", () => {
    it("is one tab stop, a group named by the app; the app's role wins", async () => {
        const { element } = await a11yChart();
        const plot = plotOf(element);
        expect(plot.getAttribute("tabindex")).toBe("0");
        expect(plot.getAttribute("role")).toBe("group");
        expect(plot.getAttribute("aria-label")).toBe("Temperature");
        const other = await a11yChart({ role: "application" });
        expect(plotOf(other.element).getAttribute("role")).toBe("application");
    });

    it("shows the focus indicator on the series, then on the point, as the keys drill in", async () => {
        const { fixture, element } = await a11yChart();
        const plot = plotOf(element);
        plot.focus();
        await settle(fixture);
        expect(plot.hasAttribute("data-focused")).toBe(true);
        expect(plot.getAttribute("data-focus-level")).toBe("chart");
        expect(indicatorOf(element)).toBeNull();
        key(plot, "ArrowRight");
        await settle(fixture);
        expect(plot.hasAttribute("data-focus-visible")).toBe(true);
        expect(plot.getAttribute("data-focus-level")).toBe("series");
        const box = indicatorOf(element);
        expect(box?.tagName).toBe("rect");
        expect(box?.getAttribute("data-level")).toBe("series");
        expect(box?.getAttribute("data-series-id")).toBe("a");
        expect(box?.getAttribute("data-series-index")).toBe("1");
        expect(box?.hasAttribute("data-index")).toBe(false);
        expect(Number(box?.getAttribute("width"))).toBeGreaterThan(0);
        expect(box?.getAttribute("class")).toBe("ring");
        expect(box?.getAttribute("pointer-events")).toBe("none");
        key(plot, "Enter");
        await settle(fixture);
        expect(plot.getAttribute("data-focus-level")).toBe("point");
        const indicator = indicatorOf(element);
        expect(indicator?.tagName).toBe("circle");
        expect(indicator?.getAttribute("data-level")).toBe("point");
        expect(indicator?.getAttribute("data-index")).toBe("0");
        expect(indicator?.getAttribute("r")).toBe("5");
        key(plot, "ArrowRight");
        await settle(fixture);
        expect(indicatorOf(element)?.getAttribute("data-index")).toBe("1");
        plot.blur();
        await settle(fixture);
        expect(indicatorOf(element)).toBeNull();
        // the focus is the model's: it is still there when the plot gets the keyboard back
        expect(plot.getAttribute("data-focus-level")).toBe("point");
    });

    it("marks the legend item of the focused series, and the legend is a group", async () => {
        const { fixture, element } = await a11yChart({
            children: `<div chartLegend aria-label="Series"></div>`,
        });
        expect(
            element
                .querySelector('[data-charts-part="legend"]')
                ?.getAttribute("role"),
        ).toBe("group");
        const item = (id: string) =>
            element.querySelector(
                `[data-charts-part="legend-item"][data-series-id="${id}"]`,
            );
        const plot = plotOf(element);
        plot.focus();
        key(plot, "ArrowDown");
        key(plot, "ArrowDown");
        await settle(fixture);
        expect(item("b")?.hasAttribute("data-focused")).toBe(true);
        expect(item("a")?.hasAttribute("data-focused")).toBe(false);
        key(plot, "Enter");
        await settle(fixture);
        expect(item("b")?.hasAttribute("data-focused")).toBe(false);
    });

    it("navigates as the root is told: wrapping, remembering, with the app's keys", async () => {
        const moves: string[] = [];
        const keymap: ChartEngineOptions["keymap"] = (defaults) => [
            { key: "j", action: "command", command: { command: "focus.in" } },
            ...defaults,
        ];
        const { element, component } = await a11yChart({
            root: `[navigation]="navigation" [keymap]="keymap" (focusChange)="moved($event.value.level)"`,
            fields: {
                navigation: { wrap: true, remember: true },
                keymap,
                moved: (level: string) => moves.push(level),
            },
        });
        const plot = plotOf(element);
        const model = component.chart?.model;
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

describe("[chartLiveRegion]", () => {
    it("is a polite, atomic status holding only the app's text", async () => {
        const { fixture, element } = await a11yChart({ throttleMs: 0 });
        const region = regionOf(element);
        expect(region.getAttribute("role")).toBe("status");
        expect(region.getAttribute("aria-live")).toBe("polite");
        expect(region.getAttribute("aria-atomic")).toBe("true");
        expect(region.getAttribute("class")).toBe("sr-only");
        expect(region.textContent).toBe("");
        const plot = plotOf(element);
        plot.focus();
        key(plot, "ArrowRight");
        await settle(fixture);
        expect(region.textContent).toBe("series a, 1 of 2, 1000 points");
        key(plot, "Enter");
        await settle(fixture);
        expect(region.textContent).toBe("point 1 of 1000");
        key(plot, "Enter");
        await settle(fixture);
        expect(region.textContent).toBe("[selection]");
    });

    it("says a repeated sentence again", async () => {
        const { fixture, element } = await a11yChart({
            throttleMs: 0,
            format: () => "same",
        });
        const region = regionOf(element);
        const plot = plotOf(element);
        plot.focus();
        key(plot, "ArrowRight");
        await settle(fixture);
        expect(region.textContent).toBe("same");
        key(plot, "ArrowRight");
        await settle(fixture);
        // a trailing no-break space, as in React: a plain one is whitespace a reader may drop
        expect(region.textContent).toBe("same ");
    });

    it("the root renders one of its own for `announce`, hidden from sight only", async () => {
        const announced = await render(
            hostOf(
                `<div chartRoot [document]="lines" [data]="data" [host]="host" [announce]="format">
                    <svg chartPlot aria-label="Temperature"></svg>
                </div>`,
                { lines: LINES, data: createData(), host: fakeHost(), format },
            ),
        );
        const region = regionOf(announced.element);
        expect(region.getAttribute("role")).toBe("status");
        expect(region.style.position).toBe("absolute");
        expect(region.style.overflow).toBe("hidden");
        const plot = plotOf(announced.element);
        plot.focus();
        key(plot, "ArrowRight");
        await vi.waitFor(() =>
            expect(region.textContent).toBe("series a, 1 of 2, 1000 points"),
        );
        announced.fixture.destroy();
        const bare = await render(
            hostOf(
                `<div chartRoot [document]="lines" [data]="data" [host]="host">
                    <svg chartPlot aria-label="Temperature"></svg>
                </div>`,
                { lines: LINES, data: createData(), host: fakeHost() },
            ),
        );
        expect(regionOf(bare.element)).toBeNull();
    });

    it("throttles a burst: the first at once, the last when it settles", async () => {
        const { fixture, element, component } = await a11yChart({
            throttleMs: 300,
        });
        // Angular's scheduler runs on timers too: render by hand while they are fake
        vi.useFakeTimers();
        const plot = plotOf(element);
        const region = regionOf(element);
        plot.focus();
        component.chart?.model.run("series.focus", { seriesId: "a" });
        vi.advanceTimersByTime(300);
        key(plot, "Enter");
        vi.advanceTimersByTime(300);
        fixture.detectChanges();
        expect(region.textContent).toBe("point 1 of 1000");
        vi.advanceTimersByTime(300);
        key(plot, "ArrowRight");
        fixture.detectChanges();
        expect(region.textContent).toBe("point 2 of 1000");
        for (let i = 0; i < 5; i++) key(plot, "ArrowRight");
        fixture.detectChanges();
        expect(region.textContent).toBe("point 2 of 1000");
        vi.advanceTimersByTime(300);
        fixture.detectChanges();
        expect(region.textContent).toBe("point 7 of 1000");
    });

    it("hands appended data to the formatter as a record, and not at all when turned off", async () => {
        const data = createData();
        const last = data.get("a")?.x.at(-1) ?? 0;
        const told = await a11yChart({
            data,
            throttleMs: 0,
            format: (announcement) =>
                announcement.kind === "data"
                    ? `${announcement.series[0]?.appended} new`
                    : "",
        });
        data.append("a", { x: [last + 1, last + 2], y: [1, 2] });
        await settle(told.fixture);
        expect(regionOf(told.element).textContent).toBe("2 new");
        told.fixture.destroy();
        const quiet = await a11yChart({
            data,
            throttleMs: 0,
            announceData: false,
        });
        data.append("a", { x: [last + 3], y: [3] });
        await settle(quiet.fixture);
        expect(regionOf(quiet.element).textContent).toBe("");
    });
});

describe("axe", () => {
    it("finds no violation on a basic chart with its legend, tooltip and live region", async () => {
        const { fixture, element, component } = await a11yChart({
            children: `
                <div chartLegend aria-label="Series">
                    <button *chartLegendTemplate="let series" [chartLegendItem]="series.id">Series {{ series.id }}</button>
                </div>
                <div chartTooltip></div>`,
        });
        component.chart?.engine.run("hover-at", { x: 500, y: 190 });
        await settle(fixture);
        const results = await axe.run(element, {
            // jsdom lays nothing out: what needs a layout is checked in the browser
            rules: { "color-contrast": { enabled: false } },
        });
        expect(results.violations.map((violation) => violation.id)).toEqual([]);
    });
});
