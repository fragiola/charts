import { describe, expect, it } from "vitest";
import {
    createCanvasPainter,
    type PaintMark,
    type PaintState,
} from "../../src/canvas/create-canvas-painter.ts";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import type { LinearScale } from "../../src/scale/create-linear-scale.ts";
import { createFixture } from "../fixtures/chart.ts";
import { fakeCanvas, fakeCanvasHost } from "../fixtures/fake-canvas.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };
const STYLE = {
    "--charts-series-a-color": "red",
    "--charts-series-b-color": "green",
    "--charts-series-c-color": "blue",
};

/** The fixture's engine (1000 × 400, attached) and a painter over a fake canvas. */
function setup(options: { paint?: boolean } = {}) {
    const { model, data } = createFixture();
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS });
    const element = fakeElement();
    engine.adapter.attach(element);
    const canvasHost = fakeCanvasHost({ ...STYLE });
    const canvas = fakeCanvas();
    const painted: { mark: PaintMark; state: PaintState }[] = [];
    const painter = createCanvasPainter({
        engine,
        model,
        canvas: canvas.canvas,
        host: canvasHost.host,
        ...(options.paint
            ? {
                  paint: (_context, mark, state) => {
                      painted.push({ mark, state });
                  },
              }
            : {}),
    });
    return {
        model,
        data,
        engine,
        fake,
        element,
        canvasHost,
        canvas,
        painter,
        painted,
    };
}

describe("the canvas painter's colours", () => {
    it("paints a light-dark() colour by the canvas' scheme, and a colour the context refuses in the element's own", () => {
        const { model, data } = createFixture();
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        engine.adapter.attach(fakeElement());
        const canvas = fakeCanvas();
        // a context that refuses what is not a colour: it keeps the style set before
        const refusing = new Proxy(canvas.context, {
            set(target, key, value) {
                if (String(value).startsWith("not-")) return true;
                return Reflect.set(target, key, value);
            },
        });
        const painter = createCanvasPainter({
            engine,
            model,
            canvas: { ...canvas.canvas, getContext: () => refusing },
            host: {
                ...fakeCanvasHost({
                    ...STYLE,
                    "--charts-series-a-color": "light-dark(red, maroon)",
                    "--charts-series-b-color": "not-a-colour",
                }).host,
                colorScheme: () => "dark",
            },
        });
        // never the series before's colour: the canvas element's
        expect(canvas.named("stroke").map((call) => call.strokeStyle)).toEqual([
            "maroon",
            "currentColor",
            "blue",
        ]);
        // drawn all the same, as SVG draws it: nothing to list
        expect(painter.get("unsupported")).toEqual([]);
    });
});

describe("the canvas painter", () => {
    it("sizes the backing store to the view times the pixel ratio, and draws each series", () => {
        const { canvas, painter } = setup();
        expect(canvas.canvas.width).toBe(1000);
        expect(canvas.canvas.height).toBe(400);
        // two lines and an area's line stroked, the area filled
        expect(canvas.named("stroke")).toHaveLength(3);
        expect(canvas.named("fill")).toHaveLength(1);
        expect(canvas.named("stroke").map((call) => call.strokeStyle)).toEqual([
            "red",
            "green",
            "blue",
        ]);
        // clipped to the plot, in CSS pixels
        expect(canvas.named("rect")[0]?.args).toEqual([50, 10, 940, 360]);
        expect(canvas.named("setTransform").at(-1)?.args).toEqual([
            1, 0, 0, 1, 0, 0,
        ]);
        expect(painter.get("paint-stats").paints).toBe(1);
    });

    it("draws the view's own pixels: the same points the SVG renderer's path goes through", () => {
        const { engine, painted } = setup({ paint: true });
        const view = engine.get("view");
        expect(painted.map((entry) => entry.mark.seriesId)).toEqual([
            "a",
            "b",
            "c",
        ]);
        expect(painted[0]?.mark.points).toBe(view.series[0]?.points);
        expect(painted[0]?.mark.length).toBe(view.series[0]?.length);
        // the area's base: zero clamped into the y domain, in pixels
        const y = view.axisBy.y;
        if (!y || y.scale.kind === "band") throw new Error("no y");
        expect(painted[2]?.mark.baseline).toBeCloseTo(y.scale.map(0), 6);
        expect(painted[0]?.state.tokens.color).toBe("red");
        expect(painted[0]?.state.plot).toBe(view.plot);
    });

    it("repaints in the same turn as a zoom commits, before any frame runs", () => {
        const { model, canvasHost, painter, fake, element } = setup();
        model.run(
            "viewport.zoom",
            { axisId: "x", factor: 0.5, around: 500_000 },
            { transient: true },
        );
        expect(painter.get("paint-stats").paints).toBe(2);
        expect(canvasHost.pendingFrames()).toBe(0);
        // a wheel step: committed in the engine's frame, painted in it
        element.dispatchEvent(input("wheel", { clientX: 500, deltaY: -100 }));
        fake.frame();
        expect(painter.get("paint-stats").paints).toBe(3);
    });

    it("does not repaint for a hover, nor for a commit that changes nothing drawn", () => {
        const { engine, model, painter } = setup();
        engine.run("hover-at", { x: 400, y: 200 });
        model.run("brush.set", {
            ranges: [{ axisId: "x", range: [1000, 5000] }],
        });
        expect(painter.get("paint-stats").paints).toBe(1);
    });

    it("reads the tokens once, and again only on a theme change, painted on the next frame", () => {
        const { model, canvasHost, canvas, painter } = setup();
        model.run("viewport.zoom", {
            axisId: "x",
            factor: 0.5,
            around: 500_000,
        });
        model.run("viewport.pan", { axisId: "x", by: 1000 });
        expect(canvasHost.reads()).toBe(1);
        canvas.clear();
        canvasHost.changeTheme({ "--charts-series-a-color": "orange" });
        expect(canvas.named("stroke")).toHaveLength(0);
        canvasHost.frame();
        expect(canvasHost.reads()).toBe(2);
        expect(canvas.named("stroke")[0]?.strokeStyle).toBe("orange");
        expect(painter.get("tokens").series.a?.color).toBe("orange");
    });

    it("resizes the backing store when the pixel ratio changes", () => {
        const { canvasHost, canvas, fake } = setup();
        canvasHost.setRatio(2);
        canvasHost.frame();
        expect(canvas.canvas.width).toBe(2000);
        expect(canvas.canvas.height).toBe(800);
        expect(canvas.named("setTransform").at(-1)?.args).toEqual([
            2, 0, 0, 2, 0, 0,
        ]);
        fake.resize({ width: 500.5, height: 300 });
        expect(canvas.canvas.width).toBe(1001);
    });

    it("dims the series with no selected point while a selection exists", () => {
        const { model, canvas, canvasHost } = setup();
        canvasHost.changeTheme({ "--charts-unselected-opacity": "0.25" });
        canvasHost.frame();
        canvas.clear();
        model.run("selection.set", { points: [{ seriesId: "b", index: 3 }] });
        const strokes = canvas.named("stroke");
        expect(strokes.map((call) => call.globalAlpha)).toEqual([
            0.25, 1, 0.25,
        ]);
    });

    it("draws scatter points as one path, squares or circles by token, and a bar series as one path", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                    {
                        id: "band",
                        dimension: "x",
                        scale: "band",
                        categories: ["p", "q"],
                    },
                ],
                series: [
                    { id: "s", kind: "scatter", xAxisId: "x", yAxisId: "y" },
                    { id: "t", kind: "scatter", xAxisId: "x", yAxisId: "y" },
                    { id: "bars", kind: "bar", xAxisId: "band", yAxisId: "y" },
                ],
            },
            { extentOf: dataExtentOf(data) },
        );
        data.set(
            "s",
            { x: new Float64Array([3, 1, 2]), y: new Float64Array([1, 2, 3]) },
            { sorted: false },
        );
        data.set(
            "t",
            { x: new Float64Array([1, 2]), y: new Float64Array([2, 1]) },
            { sorted: false },
        );
        data.set("bars", {
            x: new Float64Array([0, 1]),
            y: new Float64Array([2, 3]),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        const canvasHost = fakeCanvasHost({
            "--charts-point-size": "4",
            "--charts-series-t-point-shape": "circle",
        });
        const canvas = fakeCanvas();
        createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: canvasHost.host,
        });
        // three squares (the clip rect is the first rect), two circles, two bars in one path
        expect(canvas.named("rect")).toHaveLength(1 + 3 + 2);
        expect(canvas.named("rect")[1]?.args.slice(2)).toEqual([4, 4]);
        expect(canvas.named("arc")).toHaveLength(2);
        expect(canvas.named("fill")).toHaveLength(3);
        expect(canvas.named("fillRect")).toHaveLength(0);
        // the bars' edges are whole device pixels
        for (const call of canvas.named("rect").slice(4)) {
            for (const value of call.args as number[]) {
                expect(Number.isInteger(value)).toBe(true);
            }
        }
    });

    it("draws the cues beside colour: a dashed line stroked with its dash, points in their shape", () => {
        const { model, data } = createFixture();
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        engine.adapter.attach(fakeElement());
        const canvas = fakeCanvas();
        createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: fakeCanvasHost({
                ...STYLE,
                "--charts-series-2-dash": "6 3",
            }).host,
        });
        // the second series' line is stroked under its dash, and the dash is put back
        const dashes = canvas
            .named("setLineDash")
            .map((call) => call.args[0] as number[]);
        expect(dashes).toEqual([[6, 3], []]);
        const order = canvas.calls
            .filter((call) => ["setLineDash", "stroke"].includes(call.name))
            .map((call) => call.name);
        expect(order).toEqual([
            "stroke",
            "setLineDash",
            "stroke",
            "setLineDash",
            "stroke",
        ]);

        const points = createChartData();
        const scatter = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: ["s", "t", "u"].map((id) => ({
                    id,
                    kind: "scatter" as const,
                    xAxisId: "x",
                    yAxisId: "y",
                })),
            },
            { extentOf: dataExtentOf(points) },
        );
        for (const id of ["s", "t", "u"]) {
            points.set(
                id,
                { x: new Float64Array([1, 2]), y: new Float64Array([2, 1]) },
                { sorted: false },
            );
        }
        const scatterEngine = createChartEngine({
            model: scatter,
            data: points,
            host: createFakeHost().host,
        });
        scatterEngine.adapter.attach(fakeElement());
        const shapes = fakeCanvas();
        createCanvasPainter({
            engine: scatterEngine,
            model: scatter,
            canvas: shapes.canvas,
            host: fakeCanvasHost({
                "--charts-point-size": "6",
                "--charts-series-1-point-shape": "diamond",
                "--charts-series-2-point-shape": "triangle",
                "--charts-series-3-point-shape": "cross",
            }).host,
        });
        // two points a series, each one closed polygon: 4, 3 and 12 corners
        expect(shapes.named("closePath")).toHaveLength(6);
        expect(shapes.named("moveTo")).toHaveLength(6);
        expect(shapes.named("lineTo")).toHaveLength(2 * (3 + 2 + 11));
        expect(shapes.named("arc")).toHaveLength(0);
        expect(shapes.named("fill")).toHaveLength(3);
    });

    it("draws bars from the series' buffers through the view's transform: no rectangle is made for a zoom", () => {
        const data = createChartData();
        const categories = Array.from({ length: 40 }, (_, i) => `c${i}`);
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "band", dimension: "x", scale: "band", categories },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [
                    { id: "a", kind: "bar", xAxisId: "band", yAxisId: "y" },
                    { id: "b", kind: "bar", xAxisId: "band", yAxisId: "y" },
                ],
            },
            { extentOf: dataExtentOf(data) },
        );
        const places = new Float64Array(40).map((_, i) => i);
        data.set("a", { x: places, y: places.map((i) => 5 + (i % 7)) });
        data.set("b", { x: places, y: places.map((i) => 3 + (i % 5)) });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        engine.adapter.attach(fakeElement());
        const canvasHost = fakeCanvasHost({
            "--charts-series-1-color": "red",
            "--charts-series-2-color": "green",
            "--charts-bar-opacity": "0.5",
        });
        canvasHost.setRatio(1.5);
        const canvas = fakeCanvas();
        const painter = createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: canvasHost.host,
        });
        // a path and a fill per series, at the bars' opacity
        const fills = canvas.named("fill");
        expect(fills.map((call) => call.fillStyle)).toEqual(["red", "green"]);
        expect(fills.map((call) => call.globalAlpha)).toEqual([0.5, 0.5]);
        expect(canvas.named("rect")).toHaveLength(1 + 80);
        // every edge on a device pixel at ratio 1.5, and where the engine's own rectangle is
        const drawn = canvas.named("rect").slice(1, 41);
        const own = engine.get("view").series[0]?.bars ?? [];
        drawn.forEach((call, index) => {
            const [x, y, width, height] = call.args as number[];
            const bar = own[index];
            if (!bar) throw new Error("no bar");
            for (const edge of [x, (x as number) + (width as number)]) {
                expect((edge as number) * 1.5).toBeCloseTo(
                    Math.round((edge as number) * 1.5),
                    9,
                );
            }
            expect(Math.abs((x as number) - bar.x)).toBeLessThanOrEqual(1 / 3);
            expect(Math.abs((y as number) - bar.y)).toBeLessThanOrEqual(1 / 3);
            expect(
                Math.abs((height as number) - bar.height),
            ).toBeLessThanOrEqual(2 / 3);
        });
        // a zoom of the band axis: the same buffers under a new transform, and the engine made
        // no rectangle for the painter (they are made only when read)
        const buffers = engine.get("view").series[0]?.buffers;
        canvas.clear();
        model.run("viewport.zoom", { axisId: "band", domain: [10, 20] });
        const zoomed = engine.get("view").series[0];
        expect(zoomed?.buffers).toBe(buffers);
        // only the bars in view are traced (and their neighbours at the plot's edge)
        const traced = canvas.named("rect").length - 1;
        expect(traced).toBeGreaterThanOrEqual(20);
        expect(traced).toBeLessThanOrEqual(24);
        expect(painter.get("paint-stats").paints).toBe(2);
        // a paint function still gets the rectangles, when it reads them
        const seen: number[] = [];
        painter.run("set-paint", {
            paint: (_context, mark) => {
                seen.push(mark.bars.length);
            },
        });
        expect(seen).toEqual([40, 40]);
    });

    it("takes the canvas' own device size for the backing store, where the host tells it", () => {
        const { canvas, canvasHost, painter } = setup();
        canvasHost.setRatio(1.5);
        canvasHost.frame();
        expect(canvas.canvas.width).toBe(1500);
        const paints = painter.get("paint-stats").paints;
        // the browser laid the 1000 × 400 canvas out on 1501 × 600 device pixels: painted at once
        canvasHost.setDeviceSize(1501, 600);
        expect(canvas.canvas.width).toBe(1501);
        expect(canvas.canvas.height).toBe(600);
        expect(painter.get("paint-stats").paints).toBe(paints + 1);
        const [scaleX, , , scaleY] = (canvas
            .named("setTransform")
            .filter((call) => call.args[0] !== 1)
            .at(-1)?.args ?? []) as number[];
        expect((scaleX as number) * 1000).toBeCloseTo(1501, 9);
        expect(scaleY).toBe(1.5);
        // the same size again paints nothing; a size that is not this view's is left out
        canvasHost.setDeviceSize(1501, 600);
        expect(painter.get("paint-stats").paints).toBe(paints + 1);
        canvasHost.setDeviceSize(700, 300);
        expect(canvas.canvas.width).toBe(1500);
    });

    it("keeps a theme's oklch colours on the raster path: read back as RGB through the host", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [
                    { id: "s", kind: "scatter", xAxisId: "x", yAxisId: "y" },
                ],
            },
            { extentOf: dataExtentOf(data) },
        );
        data.set(
            "s",
            {
                x: new Float64Array([0, 5, 10]),
                y: new Float64Array([0, 5, 10]),
            },
            { sorted: false },
        );
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        const paintWith = (parse: boolean) => {
            const canvasHost = fakeCanvasHost({
                "--charts-series-1-color": "oklch(0.55 0.2 250)",
            });
            const asked: string[] = [];
            const canvas = fakeCanvas({ pixels: true });
            const painter = createCanvasPainter({
                engine,
                model,
                canvas: canvas.canvas,
                host: {
                    ...canvasHost.host,
                    ...(parse
                        ? {
                              parseColor: (value: string) => {
                                  asked.push(value);
                                  return [0, 113, 223, 1] as const;
                              },
                          }
                        : {}),
                },
            });
            return { canvas, painter, asked, canvasHost };
        };
        const plain = paintWith(false);
        expect(plain.painter.get("paint-stats").rasterPoints).toBe(0);
        expect(plain.canvas.named("rect")).toHaveLength(1 + 3);
        const parsed = paintWith(true);
        expect(parsed.painter.get("paint-stats").rasterPoints).toBe(3);
        expect(parsed.canvas.named("putImageData")).toHaveLength(1);
        // once per theme, not per paint
        model.run("viewport.zoom", { axisId: "x", domain: [2, 8] });
        expect(parsed.asked).toEqual(["oklch(0.55 0.2 250)"]);
        parsed.canvasHost.changeTheme({
            "--charts-series-1-color": "CanvasText",
        });
        parsed.canvasHost.frame();
        expect(parsed.asked).toEqual(["oklch(0.55 0.2 250)", "CanvasText"]);
    });

    it("token mode writes scatter points as pixels under the paths, circles stamped from a mask", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [
                    { id: "s", kind: "scatter", xAxisId: "x", yAxisId: "y" },
                    { id: "c", kind: "scatter", xAxisId: "x", yAxisId: "y" },
                ],
            },
            { extentOf: dataExtentOf(data) },
        );
        for (const id of ["s", "c"]) {
            data.set(
                id,
                {
                    x: new Float64Array([0, 5, 10]),
                    y: new Float64Array([0, 5, 10]),
                },
                { sorted: false },
            );
        }
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        engine.adapter.attach(fakeElement());
        const canvasHost = fakeCanvasHost({
            "--charts-color": "#ff0000",
            "--charts-series-c-point-shape": "circle",
        });
        canvasHost.setRatio(2);
        const canvas = fakeCanvas({ pixels: true });
        const painter = createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: canvasHost.host,
        });
        // the plot's region in device pixels: (50, 10) 940 × 360 at ratio 2
        expect(canvas.named("createImageData")[0]?.args).toEqual([1880, 720]);
        const put = canvas.named("putImageData")[0];
        expect(put?.args.slice(1)).toEqual([100, 20]);
        const image = put?.args[0] as { data: Uint8ClampedArray };
        const painted = image.data.filter(
            (_, i) => i % 4 === 3 && image.data[i] === 255,
        );
        // three 2 px squares at ratio 2: 4 × 4 device pixels each, clipped at the plot's corners
        expect(painted.length).toBeGreaterThan(16);
        expect(painter.get("paint-stats").rasterPoints).toBe(6);
        // no path per point, round ones included
        expect(canvas.named("arc")).toHaveLength(0);
        expect(canvas.named("rect")).toHaveLength(1);
        // paint function mode draws every series itself
        canvas.clear();
        const seen: string[] = [];
        painter.run("set-paint", {
            paint: (_context, mark) => {
                seen.push(mark.seriesId);
            },
        });
        expect(seen).toEqual(["s", "c"]);
        expect(canvas.named("putImageData")).toHaveLength(0);
        painter.run("set-paint", {});
        expect(canvas.named("putImageData")).toHaveLength(1);
    });

    it("ends a line at a gap", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
            },
            { extentOf: dataExtentOf(data) },
        );
        data.set("a", {
            x: new Float64Array([0, 1, 2, 3, 4]),
            y: new Float64Array([1, 2, Number.NaN, 3, 4]),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        const canvas = fakeCanvas();
        createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: fakeCanvasHost().host,
        });
        expect(canvas.named("moveTo")).toHaveLength(2);
        expect(canvas.named("lineTo")).toHaveLength(2);
    });

    it("draws an appended series as the SVG renderer does: the view's points, after every append", () => {
        const { engine, model, data, painted, painter } = setup({
            paint: true,
        });
        const more = (from: number) => ({
            x: [from, from + 1000, from + 2000],
            y: [3, -4, 5],
        });
        // not zoomed, then pinned to the data's end
        for (const [step, domain] of [
            [0, undefined],
            [1, [900_000, 1_002_000]],
        ] as const) {
            if (domain) model.run("viewport.zoom", { axisId: "x", domain });
            const paints = painter.get("paint-stats").paints;
            painted.length = 0;
            data.append("a", more(1_000_000 + step * 3000));
            expect(painter.get("paint-stats").paints).toBeGreaterThan(paints);
            const view = engine.get("view");
            const drawn = painted.filter(
                (entry) => entry.mark.seriesId === "a",
            );
            const last = drawn.at(-1)?.mark;
            expect(last?.points).toBe(view.series[0]?.points);
            expect(last?.length).toBe(view.series[0]?.length);
            // the path the SVG renderer writes ends where the canvas' points do
            const end = (view.series[0]?.length ?? 0) * 2;
            const [px, py] = [
                view.series[0]?.points[end - 2] as number,
                view.series[0]?.points[end - 1] as number,
            ];
            const tail = view.series[0]?.path.split("L").at(-1)?.split(",");
            expect(Number(tail?.[0])).toBeCloseTo(px, 1);
            expect(Number(tail?.[1])).toBeCloseTo(py, 1);
        }
        // scrolled back: nothing drawn changed, nothing is painted again
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 300_000] });
        const paints = painter.get("paint-stats").paints;
        data.append("a", more(1_006_000));
        expect(painter.get("paint-stats").paints).toBe(paints);
        // pinned: the appended points are in the picture
        model.run("viewport.zoom", {
            axisId: "x",
            domain: [900_000, 1_008_000],
        });
        data.append("a", more(1_009_000));
        const series = engine.get("view").series[0];
        const xScale = engine.get("view").axisBy.x?.scale as LinearScale;
        expect(series?.points[(series.length - 1) * 2]).toBeCloseTo(
            xScale.map(1_011_000),
            3,
        );
        expect(model.get("viewport").x).toEqual([903_000, 1_011_000]);
    });

    it("answers `unsupported` as the other series painters do: it draws every series, so none", () => {
        const { painter } = setup();
        expect(painter.get("unsupported")).toEqual([]);
        expect(painter.get("unsupported")).toBe(painter.get("unsupported"));
    });

    it("repaints on request, and stops listening when destroyed", () => {
        const { model, painter, canvasHost } = setup();
        expect(painter.run("repaint").ok).toBe(true);
        expect(painter.get("paint-stats").paints).toBe(2);
        expect(painter.run("refresh-tokens").ok).toBe(true);
        expect(canvasHost.reads()).toBe(2);
        expect(painter.run("nothing" as "repaint").ok).toBe(false);
        painter.destroy();
        expect(canvasHost.listeners()).toBe(0);
        model.run("viewport.zoom", {
            axisId: "x",
            factor: 0.5,
            around: 500_000,
        });
        expect(painter.get("paint-stats").paints).toBe(3);
    });
});
