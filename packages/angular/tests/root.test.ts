// The root's inputs as commands (`[(viewport)]` and the `default…` inputs), what it follows, the
// external ref and the selector (packages/react's tests/root.test.tsx, packages/vue's
// tests/root.test.ts in Angular terms).
import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it, vi } from "vitest";
import {
    CHART,
    type ChartDocument,
    type ChartState,
    createChartModel,
    dataExtentOf,
    injectChartRef,
    injectChartSelector,
} from "../src/index.ts";
import { createData, fakeHost, LINES } from "./fixtures/chart.ts";
import { hostOf, part } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

const HOST = fakeHost();
const DATA = createData();
const ONE: ChartDocument = { ...LINES, series: LINES.series.slice(0, 1) };

/** A root with a line per series; `bindings` on the root read the fields. */
function rootWith(
    bindings: string,
    fields: Record<string, unknown> = {},
    inside = "",
) {
    return render(
        hostOf(
            `<div chartRoot [data]="data" [host]="host" [chartRef]="capture" ${bindings}>
                <svg chartPlot><svg:g chartSeries><svg:path *chartSeriesTemplate chartLine /></svg:g></svg>
                ${inside}
            </div>`,
            { data: DATA, host: HOST, ...fields },
        ),
    );
}

describe("what [chartRoot] follows", () => {
    it("keeps its chart for the same content, and loads another content as a new chart", async () => {
        const document = signal<ChartDocument>(LINES);
        const { fixture, element, component } = await rootWith(
            `[document]="document()"`,
            { document },
        );
        const first = component.chart?.model;
        document.set({ ...LINES });
        await settle(fixture);
        expect(component.chart?.model).toBe(first);
        document.set(ONE);
        await settle(fixture);
        expect(component.chart?.model).not.toBe(first);
        expect(part(element, "series")).toHaveLength(1);
    });

    it("follows another model; a given model wins over the document", async () => {
        const a = createChartModel(LINES, { extentOf: dataExtentOf(DATA) });
        const b = createChartModel(ONE, { extentOf: dataExtentOf(DATA) });
        const model = signal(a);
        const { fixture, element, component } = await rootWith(
            `[model]="model()" [document]="lines"`,
            { model, lines: LINES },
        );
        expect(component.chart?.model).toBe(a);
        model.set(b);
        await settle(fixture);
        expect(component.chart?.model).toBe(b);
        expect(part(element, "series")).toHaveLength(1);
    });
});

describe("controlled and uncontrolled inputs are commands", () => {
    it("seeds a model the root creates from the default inputs", async () => {
        const { component } = await rootWith(
            `[document]="lines" [defaultViewport]="{ x: [0, 500000] }" [defaultHiddenSeries]="['b']"
             [defaultSelection]="[{ seriesId: 'a', index: 3 }]" [defaultBrush]="{ ranges: [{ axisId: 'x', range: [10, 20] }] }"`,
            { lines: LINES },
        );
        const model = component.chart?.model;
        expect(model?.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model?.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model?.get("selection")).toEqual([{ seriesId: "a", index: 3 }]);
        expect(model?.get("brush")?.ranges[0]?.range).toEqual([10, 20]);
    });

    it("leaves a model the app gives as it is: the defaults are for the root's own", async () => {
        const model = createChartModel(LINES, { extentOf: dataExtentOf(DATA) });
        await rootWith(
            `[model]="model" [defaultViewport]="{ x: [0, 500000] }"`,
            { model },
        );
        expect(model.get("viewport")).toEqual({});
    });

    it("applies controlled values, emits the outputs and their details, and runs no command for equal values", async () => {
        const brush = signal<unknown>({
            ranges: [{ axisId: "x", range: [400_000, 200_000] }],
        });
        const focusedPoint = signal<unknown>({ seriesId: "a", index: 5 });
        const viewport = signal<unknown>({});
        const hiddenSeries = signal<unknown>([]);
        const selection = signal<unknown>([]);
        const events = {
            brush: vi.fn(),
            brushDetails: vi.fn(),
            focusedPoint: vi.fn(),
            focusedPointDetails: vi.fn(),
            viewport: vi.fn(),
            viewportDetails: vi.fn(),
            hiddenSeries: vi.fn(),
            hiddenSeriesDetails: vi.fn(),
            selection: vi.fn(),
            selectionDetails: vi.fn(),
            focus: vi.fn(),
            commit: vi.fn(),
        };
        const { fixture, component } = await rootWith(
            `[document]="lines" [brush]="brush()" [focusedPoint]="focusedPoint()" [viewport]="viewport()"
             [hiddenSeries]="hiddenSeries()" [selection]="selection()"
             (brushChange)="events.brush($event)" (brushChangeDetails)="events.brushDetails($event)"
             (focusedPointChange)="events.focusedPoint($event)" (focusedPointChangeDetails)="events.focusedPointDetails($event)"
             (viewportChange)="events.viewport($event)" (viewportChangeDetails)="events.viewportDetails($event)"
             (hiddenSeriesChange)="events.hiddenSeries($event)" (hiddenSeriesChangeDetails)="events.hiddenSeriesDetails($event)"
             (selectionChange)="events.selection($event)" (selectionChangeDetails)="events.selectionDetails($event)"
             (focusChange)="events.focus($event)" (commit)="events.commit($event)"`,
            {
                lines: LINES,
                brush,
                focusedPoint,
                viewport,
                hiddenSeries,
                selection,
                events,
            },
        );
        const model = component.chart?.model;
        // the model keeps a range ascending
        expect(model?.get("brush")?.ranges[0]?.range).toEqual([
            200_000, 400_000,
        ]);
        expect(model?.get("focused-point")).toEqual({
            seriesId: "a",
            index: 5,
        });
        const commits: string[] = [];
        model?.subscribe((event) => commits.push(event.command));
        // the same values in new objects run no command
        brush.set({ ranges: [{ axisId: "x", range: [400_000, 200_000] }] });
        focusedPoint.set({ seriesId: "a", index: 5 });
        await settle(fixture);
        expect(commits).toEqual([]);
        brush.set(null);
        focusedPoint.set(null);
        await settle(fixture);
        expect(commits).toEqual(["brush.clear", "point.blur"]);
        expect(model?.get("brush")).toBeNull();
        expect(events.brush).toHaveBeenLastCalledWith(null);
        expect(events.brushDetails).toHaveBeenLastCalledWith({
            value: null,
            event: expect.objectContaining({ command: "brush.clear" }),
        });
        expect(events.focusedPointDetails).toHaveBeenLastCalledWith({
            value: null,
            event: expect.objectContaining({ command: "point.blur" }),
        });
        viewport.set({ x: [0, 500_000] });
        hiddenSeries.set(["b"]);
        selection.set([{ seriesId: "a", index: 1 }]);
        await settle(fixture);
        expect(model?.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model?.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model?.get("selection")).toEqual([{ seriesId: "a", index: 1 }]);
        // a command of the app's own is reported too
        model?.run("point.focus", { seriesId: "a", index: 1 });
        expect(events.focusedPoint).toHaveBeenLastCalledWith({
            seriesId: "a",
            index: 1,
        });
        model?.run("series.show", { seriesId: "b" });
        model?.run("viewport.reset", {});
        model?.run("selection.clear", {});
        expect(events.focus).toHaveBeenCalled();
        expect(events.hiddenSeries).toHaveBeenLastCalledWith([]);
        expect(events.hiddenSeriesDetails).toHaveBeenCalled();
        expect(events.viewport).toHaveBeenLastCalledWith({});
        expect(events.viewportDetails).toHaveBeenCalled();
        expect(events.selection).toHaveBeenLastCalledWith([]);
        expect(events.selectionDetails).toHaveBeenCalled();
        expect(events.commit).toHaveBeenCalled();
    });

    it("applies the controlled values it starts with silently, as React does, and reports the next ones", async () => {
        const viewport = signal<unknown>({ x: [0, 500_000] });
        const events = {
            viewport: vi.fn(),
            viewportDetails: vi.fn(),
            hiddenSeries: vi.fn(),
            focusedPoint: vi.fn(),
            focus: vi.fn(),
            commit: vi.fn(),
        };
        const { fixture, component } = await rootWith(
            `[document]="lines" [viewport]="viewport()" [hiddenSeries]="['b']" [focusedPoint]="{ seriesId: 'a', index: 2 }"
             (viewportChange)="events.viewport($event)" (viewportChangeDetails)="events.viewportDetails($event)"
             (hiddenSeriesChange)="events.hiddenSeries($event)" (focusedPointChange)="events.focusedPoint($event)"
             (focusChange)="events.focus($event)" (commit)="events.commit($event)"`,
            { lines: LINES, viewport, events },
        );
        const model = component.chart?.model;
        expect(model?.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model?.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model?.get("focused-point")).toEqual({
            seriesId: "a",
            index: 2,
        });
        for (const listener of Object.values(events)) {
            expect(listener).not.toHaveBeenCalled();
        }
        viewport.set({ x: [0, 400_000] });
        await settle(fixture);
        expect(events.viewport).toHaveBeenLastCalledWith({ x: [0, 400_000] });
        expect(events.commit).toHaveBeenCalledTimes(1);
    });

    it("works with a two-way binding in a template", async () => {
        const hidden = signal<string[]>([]);
        const { fixture, element, component } = await render(
            hostOf(
                `<div chartRoot [document]="lines" [data]="data" [host]="host" [chartRef]="capture" [(hiddenSeries)]="hidden">
                    <svg chartPlot></svg>
                </div>
                <output>{{ hidden().join(",") }}</output>`,
                { lines: LINES, data: DATA, host: HOST, hidden },
            ),
        );
        component.chart?.model.run("series.hide", { seriesId: "a" });
        await settle(fixture);
        expect(element.querySelector("output")?.textContent).toBe("a");
        hidden.set([]);
        await settle(fixture);
        expect(
            component.chart?.model.is("series-hidden", { seriesId: "a" }),
        ).toBe(false);
    });
});

const zoomed = (state: ChartState) => Object.keys(state.viewport).length > 0;

@Component({
    imports: [CHART],
    template: `
        <button type="button" [attr.data-ready]="chart.current ? '' : null" [disabled]="!isZoomed()"
            (click)="chart.current?.model?.run('viewport.reset', {})"></button>
        @if (show()) {
            <div chartRoot [document]="lines" [data]="data" [host]="host" [chartRef]="chart"><svg chartPlot></svg></div>
        }
        <output>{{ count() }}</output>
    `,
})
class Toolbar {
    readonly lines = LINES;
    readonly data = DATA;
    readonly host = HOST;
    readonly show = signal(true);
    readonly chart = injectChartRef();
    readonly isZoomed = injectChartSelector(zoomed, { chart: this.chart });
    readonly count = injectChartSelector((state) => state.selection.length, {
        chart: this.chart,
    });
}

@Component({
    selector: "app-inside",
    template: `{{ record(isZoomed()) }}`,
})
class Inside {
    static seen: boolean[] = [];
    readonly isZoomed = injectChartSelector(zoomed);
    record(value: boolean) {
        Inside.seen.push(value);
        return "";
    }
}

describe("injectChartRef and injectChartSelector", () => {
    it("gives a control outside the root the chart, and the slice it selects", async () => {
        const { fixture, element, component } = await render(Toolbar);
        const button = element.querySelector("button") as HTMLButtonElement;
        expect(button.hasAttribute("data-ready")).toBe(true);
        expect(button.disabled).toBe(true);
        component.chart.current?.model.run("selection.set", {
            points: [{ seriesId: "a", index: 1 }],
        });
        await settle(fixture);
        expect(element.querySelector("output")?.textContent).toBe("1");
        component.chart.current?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await settle(fixture);
        expect(button.disabled).toBe(false);
        button.click();
        await settle(fixture);
        expect(button.disabled).toBe(true);
        component.show.set(false);
        await settle(fixture);
        expect(component.chart.current).toBeNull();
        expect(button.hasAttribute("data-ready")).toBe(false);
    });

    it("also takes a callback", async () => {
        const callback = vi.fn();
        const { fixture } = await render(
            hostOf(
                `<div chartRoot [document]="lines" [data]="data" [host]="host" [chartRef]="callback"></div>`,
                { lines: LINES, data: DATA, host: HOST, callback },
            ),
        );
        expect(callback.mock.calls[0]?.[0].engine).toBeDefined();
        fixture.destroy();
        expect(callback).toHaveBeenLastCalledWith(null);
    });

    it("inside the root, selects from the enclosing chart; outside, it says so", async () => {
        Inside.seen = [];
        const { fixture, component } = await render(
            hostOf(
                `<div chartRoot [document]="lines" [data]="data" [host]="host" [chartRef]="capture"><app-inside /></div>`,
                { lines: LINES, data: DATA, host: HOST },
                [Inside],
            ),
        );
        component.chart?.engine.run("hover-at", { x: 300, y: 100 });
        component.chart?.model.run("series.hide", { seriesId: "b" });
        await settle(fixture);
        expect(Inside.seen.at(-1)).toBe(false);
        expect(Inside.seen.every((value) => value === false)).toBe(true);
        component.chart?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await settle(fixture);
        expect(Inside.seen.at(-1)).toBe(true);
        expect(() => TestBed.createComponent(Inside)).toThrow(
            /inside \[chartRoot\]/,
        );
    });
});

describe("the life cycle", () => {
    it("holds no model or data subscription after it is destroyed", async () => {
        const live = { model: 0, data: 0 };
        const counted = <T extends (listener: never) => () => void>(
            subscribe: T,
            key: "model" | "data",
        ) =>
            ((listener: never) => {
                live[key]++;
                const stop = subscribe(listener);
                return () => {
                    live[key]--;
                    stop();
                };
            }) as T;
        const source = createData();
        const data = {
            ...source,
            subscribe: counted(source.subscribe, "data"),
        };
        const base = createChartModel(LINES, {
            extentOf: dataExtentOf(source),
        });
        const model = { ...base, subscribe: counted(base.subscribe, "model") };
        const { fixture } = await rootWith(
            `[model]="model"`,
            { model, data },
            `<svg><svg:g chartCrosshair /></svg><div chartLegend></div><div chartTooltip></div><div chartEmpty></div>`,
        );
        expect(live.model).toBeGreaterThan(0);
        expect(live.data).toBeGreaterThan(0);
        fixture.destroy();
        expect(live).toEqual({ model: 0, data: 0 });
    });
});
