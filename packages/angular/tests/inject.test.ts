// The lower layer: the injection functions give the app's own directives and components what the
// parts read, as signals that follow the chart (packages/react's hooks, packages/vue's
// composables, in Angular's form: signals, and `{ state, props }` bound on the host).
import { Component, Directive } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import {
    injectChart,
    injectChartAxis,
    injectChartBrush,
    injectChartEmpty,
    injectChartFormat,
    injectChartGesture,
    injectChartHover,
    injectChartHoverPoints,
    injectChartLayout,
    injectChartLegendItem,
    injectChartSeries,
    injectChartSummary,
    injectChartView,
} from "../src/index.ts";
import { createData, fakeHost, LINES } from "./fixtures/chart.ts";
import { hostOf } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

@Component({ selector: "app-probe", template: "" })
class Probe {
    static last: Probe | undefined;
    readonly chart = injectChart();
    readonly axis = injectChartAxis("x");
    readonly hover = injectChartHover();
    readonly points = injectChartHoverPoints();
    readonly view = injectChartView();
    readonly layout = injectChartLayout();
    readonly summary = injectChartSummary();
    readonly brush = injectChartBrush();
    readonly empty = injectChartEmpty();
    readonly gesture = injectChartGesture();
    readonly format = injectChartFormat();
    constructor() {
        Probe.last = this;
    }
}

@Directive({ selector: "[appSeries]", exportAs: "appSeries" })
class AppSeries {
    readonly series = injectChartSeries();
}

@Directive({ selector: "[appLegendItem]", exportAs: "appLegendItem" })
class AppLegendItem {
    readonly item = injectChartLegendItem("b");
}

@Component({ selector: "app-hover", template: "" })
class HoverOutside {
    readonly hover = injectChartHover();
}

const within = (inside: string, plot = "") =>
    render(
        hostOf(
            `<div chartRoot [document]="lines" [data]="data" [host]="host" [chartRef]="capture">
                <svg chartPlot>${plot}</svg>
                ${inside}
            </div>`,
            { lines: LINES, data: createData(), host: fakeHost() },
            [Probe, AppSeries, AppLegendItem],
        ),
    );

describe("the injection functions", () => {
    it("give the chart's state as signals that follow it", async () => {
        const { fixture, element } = await within(`<app-probe />`);
        const probe = Probe.last as Probe;
        expect(probe.axis.state()).toMatchObject({
            axisId: "x",
            dimension: "x",
            edge: "bottom",
            zoomed: false,
        });
        expect(probe.axis.props()).toEqual({
            "data-axis-id": "x",
            "data-dimension": "x",
            "data-edge": "bottom",
        });
        // the props are on the host of the component that asked for them
        expect(
            element.querySelector("app-probe")?.getAttribute("data-axis-id"),
        ).toBe("x");
        expect(probe.hover()).toBeNull();
        expect(probe.points()).toEqual([]);
        expect(probe.view().series).toHaveLength(2);
        expect(probe.layout()).toBeUndefined();
        expect(probe.summary().series).toHaveLength(2);
        expect(probe.brush()).toBeNull();
        expect(probe.empty()).toBe(false);
        expect(probe.gesture()).toEqual({
            panning: false,
            brushing: false,
            zooming: false,
            pressing: false,
        });
        expect(probe.format()).toBeUndefined();
        probe.chart.engine.run("hover-at", { x: 500, y: 190 });
        probe.chart.model.run("brush.set", {
            ranges: [{ axisId: "x", range: [200_000, 400_000] }],
        });
        probe.chart.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await settle(fixture);
        expect(probe.hover()).not.toBeNull();
        expect(probe.points()).toHaveLength(2);
        expect(probe.brush()).not.toBeNull();
        expect(probe.axis.state()).toMatchObject({ zoomed: true });
        expect(probe.axis.props()).toMatchObject({ "data-zoomed": "" });
        expect(
            element.querySelector("app-probe")?.hasAttribute("data-zoomed"),
        ).toBe(true);
    });

    it("injectChartSeries and injectChartLegendItem bind the state and the props on the app's own element", async () => {
        const { fixture, element } = await within(
            `<button appLegendItem #legend="appLegendItem" [attr.data-id]="legend.item.state().seriesId"></button>`,
            `<svg:g chartSeries><svg:path *chartSeriesTemplate appSeries #series="appSeries" [attr.data-index-state]="series.series.state().seriesIndex" /></svg:g>`,
        );
        const paths = element.querySelectorAll("path[data-index-state]");
        expect(
            [...paths].map((path) => path.getAttribute("data-series-id")),
        ).toEqual(["a", "b"]);
        expect(paths[1]?.getAttribute("data-index-state")).toBe("2");
        const button = element.querySelector(
            "button[data-id]",
        ) as HTMLButtonElement;
        expect(button.getAttribute("data-charts-part")).toBe("legend-item");
        expect(button.getAttribute("aria-pressed")).toBe("true");
        button.click();
        await settle(fixture);
        expect(button.getAttribute("aria-pressed")).toBe("false");
        expect(button.hasAttribute("data-hidden")).toBe(true);
        expect(element.querySelectorAll("path[data-index-state]")).toHaveLength(
            1,
        );
    });

    it("throw outside [chartRoot]: a wiring mistake", () => {
        expect(() => TestBed.createComponent(HoverOutside)).toThrow(
            /inside \[chartRoot\]/,
        );
    });
});
