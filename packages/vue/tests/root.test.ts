// The root's props as commands (`v-model:*` and the `default-*` props), what it follows, the
// external ref and the selector composable (packages/react's tests/root.test.tsx in Vue terms).
import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref, shallowRef } from "vue";
import {
    Chart,
    type ChartContextValue,
    type ChartDocument,
    type ChartState,
    createChartModel,
    dataExtentOf,
    useChartRef,
    useChartSelector,
} from "../src/index.ts";
import { Capture, createData, fakeHost, LINES } from "./fixtures/chart.ts";

type Into = { current: ChartContextValue | null };
const HOST = fakeHost();
const DATA = createData();

/** A root with a line per series, and its props from a reactive record. */
function rootWith(
    props: () => Record<string, unknown>,
    into?: Into,
    children: () => unknown[] = () => [],
) {
    return mount(
        defineComponent({
            setup: () => () =>
                h(
                    Chart.Root,
                    { document: LINES, data: DATA, host: HOST, ...props() },
                    () => [
                        h(Chart.Plot, null, () => [
                            h(Chart.Series, null, {
                                default: () => [h(Chart.Line)],
                            }),
                        ]),
                        ...children(),
                        into ? h(Capture, { into }) : null,
                    ],
                ),
        }),
        { attachTo: document.body },
    );
}

const ONE: ChartDocument = { ...LINES, series: LINES.series.slice(0, 1) };

describe("what Chart.Root follows", () => {
    it("keeps its chart for the same content, and loads another content as a new chart", async () => {
        const into: Into = { current: null };
        const document = shallowRef<ChartDocument>(LINES);
        const wrapper = rootWith(() => ({ document: document.value }), into);
        await nextTick();
        const first = into.current?.model;
        document.value = { ...LINES };
        await nextTick();
        expect(into.current?.model).toBe(first);
        document.value = ONE;
        await nextTick();
        expect(into.current?.model).not.toBe(first);
        expect(
            wrapper.element.querySelectorAll('[data-charts-part="series"]'),
        ).toHaveLength(1);
    });

    it("follows another model; a given model wins over the document", async () => {
        const into: Into = { current: null };
        const a = createChartModel(LINES, { extentOf: dataExtentOf(DATA) });
        const b = createChartModel(ONE, { extentOf: dataExtentOf(DATA) });
        const model = shallowRef(a);
        const wrapper = rootWith(() => ({ model: model.value }), into);
        await nextTick();
        expect(into.current?.model).toBe(a);
        model.value = b;
        await nextTick();
        expect(into.current?.model).toBe(b);
        expect(
            wrapper.element.querySelectorAll('[data-charts-part="series"]'),
        ).toHaveLength(1);
    });
});

describe("controlled and uncontrolled props are commands", () => {
    it("seeds a model the root creates from the default props", async () => {
        const into: Into = { current: null };
        rootWith(
            () => ({
                defaultViewport: { x: [0, 500_000] },
                defaultHiddenSeries: ["b"],
                defaultSelection: [{ seriesId: "a", index: 3 }],
                defaultBrush: { ranges: [{ axisId: "x", range: [10, 20] }] },
            }),
            into,
        );
        await nextTick();
        const model = into.current?.model;
        expect(model?.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model?.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model?.get("selection")).toEqual([{ seriesId: "a", index: 3 }]);
        expect(model?.get("brush")?.ranges[0]?.range).toEqual([10, 20]);
    });

    it("leaves a model the app gives as it is: the defaults are for the root's own", async () => {
        const model = createChartModel(LINES, { extentOf: dataExtentOf(DATA) });
        rootWith(() => ({ model, defaultViewport: { x: [0, 500_000] } }));
        await nextTick();
        expect(model.get("viewport")).toEqual({});
    });

    it("applies controlled values, emits update:* and the change events, and runs no command for equal values", async () => {
        const into: Into = { current: null };
        const brush = shallowRef<unknown>({
            ranges: [{ axisId: "x", range: [400_000, 200_000] }],
        });
        const focusedPoint = shallowRef<unknown>({ seriesId: "a", index: 5 });
        const viewport = shallowRef<unknown>({});
        const hiddenSeries = shallowRef<unknown>([]);
        const selection = shallowRef<unknown>([]);
        const events = {
            "onUpdate:brush": vi.fn(),
            onBrushChange: vi.fn(),
            "onUpdate:focusedPoint": vi.fn(),
            onFocusedPointChange: vi.fn(),
            "onUpdate:viewport": vi.fn(),
            onViewportChange: vi.fn(),
            "onUpdate:hiddenSeries": vi.fn(),
            onHiddenSeriesChange: vi.fn(),
            "onUpdate:selection": vi.fn(),
            onSelectionChange: vi.fn(),
            onFocusChange: vi.fn(),
            onCommit: vi.fn(),
        };
        rootWith(
            () => ({
                brush: brush.value,
                focusedPoint: focusedPoint.value,
                viewport: viewport.value,
                hiddenSeries: hiddenSeries.value,
                selection: selection.value,
                ...events,
            }),
            into,
        );
        await nextTick();
        const model = into.current?.model;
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
        brush.value = { ranges: [{ axisId: "x", range: [400_000, 200_000] }] };
        focusedPoint.value = { seriesId: "a", index: 5 };
        await nextTick();
        expect(commits).toEqual([]);
        brush.value = null;
        focusedPoint.value = null;
        await nextTick();
        expect(commits).toEqual(["brush.clear", "point.blur"]);
        expect(model?.get("brush")).toBeNull();
        expect(events["onUpdate:brush"]).toHaveBeenLastCalledWith(null);
        expect(events.onBrushChange).toHaveBeenLastCalledWith(
            null,
            expect.objectContaining({ command: "brush.clear" }),
        );
        expect(events.onFocusedPointChange).toHaveBeenLastCalledWith(
            null,
            expect.objectContaining({ command: "point.blur" }),
        );
        viewport.value = { x: [0, 500_000] };
        hiddenSeries.value = ["b"];
        selection.value = [{ seriesId: "a", index: 1 }];
        await nextTick();
        expect(model?.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model?.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model?.get("selection")).toEqual([{ seriesId: "a", index: 1 }]);
        // a command of the app's own is reported too
        model?.run("point.focus", { seriesId: "a", index: 1 });
        expect(events["onUpdate:focusedPoint"]).toHaveBeenLastCalledWith({
            seriesId: "a",
            index: 1,
        });
        model?.run("series.show", { seriesId: "b" });
        model?.run("viewport.reset", {});
        model?.run("selection.clear", {});
        expect(events.onFocusChange).toHaveBeenCalled();
        expect(events["onUpdate:hiddenSeries"]).toHaveBeenLastCalledWith([]);
        expect(events.onHiddenSeriesChange).toHaveBeenCalled();
        expect(events["onUpdate:viewport"]).toHaveBeenLastCalledWith({});
        expect(events.onViewportChange).toHaveBeenCalled();
        expect(events["onUpdate:selection"]).toHaveBeenLastCalledWith([]);
        expect(events.onSelectionChange).toHaveBeenCalled();
        expect(events.onCommit).toHaveBeenCalled();
    });

    it("applies the controlled values it mounts with silently, as React does, and reports the next ones", async () => {
        const into: Into = { current: null };
        const viewport = shallowRef<unknown>({ x: [0, 500_000] });
        const events = {
            "onUpdate:viewport": vi.fn(),
            onViewportChange: vi.fn(),
            "onUpdate:hiddenSeries": vi.fn(),
            "onUpdate:focusedPoint": vi.fn(),
            onFocusChange: vi.fn(),
            onCommit: vi.fn(),
        };
        rootWith(
            () => ({
                viewport: viewport.value,
                hiddenSeries: ["b"],
                focusedPoint: { seriesId: "a", index: 2 },
                ...events,
            }),
            into,
        );
        await nextTick();
        const model = into.current?.model;
        expect(model?.get("viewport")).toEqual({ x: [0, 500_000] });
        expect(model?.is("series-hidden", { seriesId: "b" })).toBe(true);
        expect(model?.get("focused-point")).toEqual({
            seriesId: "a",
            index: 2,
        });
        for (const listener of Object.values(events)) {
            expect(listener).not.toHaveBeenCalled();
        }
        viewport.value = { x: [0, 400_000] };
        await nextTick();
        expect(events["onUpdate:viewport"]).toHaveBeenLastCalledWith({
            x: [0, 400_000],
        });
        expect(events.onCommit).toHaveBeenCalledTimes(1);
    });

    it("works with v-model in a template", async () => {
        const into: Into = { current: null };
        const wrapper = mount(
            defineComponent({
                components: {
                    ChartRoot: Chart.Root,
                    ChartPlot: Chart.Plot,
                    Capture,
                },
                setup: () => ({
                    LINES,
                    DATA,
                    HOST,
                    into,
                    hidden: ref<string[]>([]),
                }),
                template: `
                    <ChartRoot :document="LINES" :data="DATA" :host="HOST" v-model:hidden-series="hidden">
                        <ChartPlot />
                        <Capture :into="into" />
                    </ChartRoot>
                    <output>{{ hidden.join(",") }}</output>`,
            }),
            { attachTo: document.body },
        );
        await nextTick();
        into.current?.model.run("series.hide", { seriesId: "a" });
        await nextTick();
        expect(document.body.querySelector("output")?.textContent).toBe("a");
        (wrapper.vm as unknown as { hidden: string[] }).hidden = [];
        await nextTick();
        expect(into.current?.model.is("series-hidden", { seriesId: "a" })).toBe(
            false,
        );
    });
});

const zoomed = (state: ChartState) => Object.keys(state.viewport).length > 0;

describe("useChartRef and useChartSelector", () => {
    it("gives a control outside the root the chart, and the slice it selects", async () => {
        const show = ref(true);
        let renders = 0;
        let handle: ReturnType<typeof useChartRef> | undefined;
        mount(
            defineComponent({
                setup() {
                    const chart = useChartRef();
                    handle = chart;
                    const isZoomed = useChartSelector(zoomed, { chart });
                    return () => {
                        renders++;
                        return [
                            h("button", {
                                type: "button",
                                "data-ready": chart.value ? "" : undefined,
                                disabled: !isZoomed.value,
                                onClick: () =>
                                    chart.value?.model.run(
                                        "viewport.reset",
                                        {},
                                    ),
                            }),
                            show.value
                                ? h(
                                      Chart.Root,
                                      {
                                          document: LINES,
                                          data: DATA,
                                          host: HOST,
                                          chartRef: chart,
                                      },
                                      () => [h(Chart.Plot)],
                                  )
                                : null,
                        ];
                    };
                },
            }),
            { attachTo: document.body },
        );
        await nextTick();
        const button = document.body.querySelector(
            "button",
        ) as HTMLButtonElement;
        expect(button.hasAttribute("data-ready")).toBe(true);
        expect(button.disabled).toBe(true);
        const settled = renders;
        handle?.value?.model.run("selection.set", {
            points: [{ seriesId: "a", index: 1 }],
        });
        await nextTick();
        // a commit that leaves the selected slice alone renders nothing
        expect(renders).toBe(settled);
        handle?.value?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await nextTick();
        expect(button.disabled).toBe(false);
        expect(renders).toBe(settled + 1);
        button.click();
        await nextTick();
        expect(button.disabled).toBe(true);
        show.value = false;
        await nextTick();
        expect(handle?.value).toBeNull();
        expect(button.hasAttribute("data-ready")).toBe(false);
    });

    it("also takes a callback", async () => {
        const callback = vi.fn();
        const wrapper = rootWith(() => ({ chartRef: callback }));
        await nextTick();
        expect(callback.mock.calls[0]?.[0].engine).toBeDefined();
        wrapper.unmount();
        expect(callback).toHaveBeenLastCalledWith(null);
    });

    it("inside the root, selects from the enclosing chart; outside, it says so", async () => {
        const seen: boolean[] = [];
        const Inside = defineComponent({
            setup() {
                const value = useChartSelector(zoomed);
                return () => {
                    seen.push(value.value);
                    return null;
                };
            },
        });
        const into: Into = { current: null };
        rootWith(
            () => ({}),
            into,
            () => [h(Inside)],
        );
        await nextTick();
        into.current?.engine.run("hover-at", { x: 300, y: 100 });
        into.current?.model.run("series.hide", { seriesId: "b" });
        await nextTick();
        expect(seen).toEqual([false]);
        into.current?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await nextTick();
        expect(seen).toEqual([false, true]);
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        expect(() => mount(Inside)).toThrow(/inside <Chart.Root>/);
        warn.mockRestore();
    });
});

describe("the life cycle", () => {
    it("holds no model or data subscription after unmount", async () => {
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
        const wrapper = rootWith(
            () => ({ model, data }),
            undefined,
            () => [
                h(Chart.Crosshair),
                h(Chart.Legend),
                h(Chart.Tooltip),
                h(Chart.Empty),
            ],
        );
        await nextTick();
        expect(live.model).toBeGreaterThan(0);
        expect(live.data).toBeGreaterThan(0);
        wrapper.unmount();
        expect(live).toEqual({ model: 0, data: 0 });
    });
});
