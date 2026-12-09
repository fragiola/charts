// The canvas frame pipeline of Epic C: the zoom preview (transform, then refine), the level of
// detail for dense points (the same pixels, the real points for hits and keys), and the envelope
// fill of downsampled lines.
import { describe, expect, it } from "vitest";
import type { OffPageCanvas } from "../../src/canvas/canvas-host.ts";
import { createCanvasPainter } from "../../src/canvas/create-canvas-painter.ts";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFixture } from "../fixtures/chart.ts";
import { fakeCanvas, fakeCanvasHost } from "../fixtures/fake-canvas.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };
const STYLE = {
    "--charts-series-a-color": "red",
    "--charts-series-b-color": "green",
    "--charts-series-c-color": "blue",
};

/** A canvas host that can make off-page canvases (the preview's copy), recording their calls. */
function previewHost(style: Record<string, string>) {
    const canvasHost = fakeCanvasHost(style);
    const surfaces: ReturnType<typeof fakeCanvas>[] = [];
    const host = {
        ...canvasHost.host,
        createCanvas: (width: number, height: number): OffPageCanvas => {
            const surface = fakeCanvas();
            surface.canvas.width = width;
            surface.canvas.height = height;
            surfaces.push(surface);
            return surface.canvas as unknown as OffPageCanvas;
        },
    };
    return { ...canvasHost, host, surfaces };
}

function lines() {
    const { model, data } = createFixture();
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS });
    const element = fakeElement();
    engine.adapter.attach(element);
    const canvasHost = previewHost({ ...STYLE });
    const canvas = fakeCanvas();
    const painter = createCanvasPainter({
        engine,
        model,
        canvas: canvas.canvas,
        host: canvasHost.host,
    });
    /** one wheel step at x = 500, committed in the engine's frame */
    const wheel = (deltaY: number) => {
        element.dispatchEvent(input("wheel", { clientX: 500, deltaY }));
        fake.frame();
    };
    return { model, engine, fake, canvasHost, canvas, painter, wheel };
}

describe("the zoom preview (transform, then refine)", () => {
    it("draws a wheel step as the last exact frame scaled about the pointer, at once", () => {
        const { canvas, painter, wheel, canvasHost } = lines();
        // the exact frame was copied off the page
        expect(canvasHost.surfaces).toHaveLength(1);
        expect(canvasHost.surfaces[0]?.named("drawImage")).toHaveLength(1);
        canvas.clear();
        wheel(-20);
        const stats = painter.get("paint-stats");
        expect(stats.previewing).toBe(true);
        expect(stats.previews).toBe(1);
        // no path traced: one drawImage under a transform that scales about x = 500
        expect(canvas.named("stroke")).toHaveLength(0);
        expect(canvas.named("drawImage")).toHaveLength(1);
        const [sx, , , sy, tx, ty] = (canvas.named("setTransform").at(-1)
            ?.args ?? []) as number[];
        expect(sx).toBeCloseTo(Math.exp(20 * 0.0015), 6);
        expect(sy).toBe(1);
        expect(ty).toBe(0);
        // the pointer's pixel stays put: 500 × sx + tx = 500
        expect(500 * (sx as number) + (tx as number)).toBeCloseTo(500, 6);
    });

    it("paints exactly two frames after the gesture's last step", () => {
        const { canvas, painter, wheel, canvasHost } = lines();
        wheel(-20);
        canvas.clear();
        canvasHost.frame();
        expect(painter.get("paint-stats").previewing).toBe(true);
        canvasHost.frame();
        expect(painter.get("paint-stats").previewing).toBe(false);
        expect(canvas.named("stroke").length).toBeGreaterThan(0);
        // and copies the new exact frame for the next preview
        expect(canvasHost.surfaces[0]?.named("drawImage")).toHaveLength(2);
    });

    it("waits, during a gesture, for a rest as long as the exact frame takes", () => {
        const { model, data } = createFixture();
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        const canvasHost = previewHost({ ...STYLE });
        // a clock the test moves; while `step` is set every reading moves it (a slow paint)
        const clock = { time: 0, step: 20 };
        const canvas = fakeCanvas();
        const painter = createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: {
                ...canvasHost.host,
                now: () => {
                    clock.time += clock.step;
                    return clock.time;
                },
            },
        });
        const exactMs = painter.get("paint-stats").paintMs;
        expect(exactMs).toBeGreaterThanOrEqual(20);
        clock.step = 0;
        element.dispatchEvent(input("wheel", { clientX: 500, deltaY: -20 }));
        fake.frame();
        expect(painter.get("paint-stats").previewing).toBe(true);
        canvas.clear();
        // the frame after the step: the rest starts
        canvasHost.frame();
        // a frame with no step, sooner than an exact frame takes: a late step, not a rest
        clock.time += exactMs / 2;
        canvasHost.frame();
        expect(painter.get("paint-stats").previewing).toBe(true);
        expect(canvas.named("stroke")).toHaveLength(0);
        // the rest lasted as long as the repaint: painted exactly
        clock.time += exactMs / 2;
        canvasHost.frame();
        expect(painter.get("paint-stats").previewing).toBe(false);
        expect(canvas.named("stroke").length).toBeGreaterThan(0);
    });

    it("keeps previewing while the steps keep coming, until the drift is too large", () => {
        const { canvas, painter, wheel, canvasHost } = lines();
        // each step 3 % closer: the eighth passes ×1.25 from the exact frame
        let exactPaints = 0;
        for (let step = 0; step < 10; step++) {
            canvas.clear();
            wheel(-20);
            canvasHost.frame();
            if (canvas.named("stroke").length > 0) exactPaints++;
        }
        expect(exactPaints).toBe(1);
        expect(painter.get("paint-stats").previews).toBe(9);
    });

    it("paints exactly for a zoom that is not a gesture (a command, a synced chart)", () => {
        const { model, canvas, painter } = lines();
        canvas.clear();
        model.run(
            "viewport.zoom",
            { axisId: "x", factor: 0.9, around: 500_000 },
            { transient: true },
        );
        expect(painter.get("paint-stats").previewing).toBe(false);
        expect(canvas.named("stroke").length).toBeGreaterThan(0);
    });

    it("re-stamps the ink of downsampled lines on a zoom step instead of stretching the picture", () => {
        const { model, data } = createFixture(20_000);
        // lines alone: the area's fill is not ink a step can re-stamp
        model.run("series.remove", { seriesId: "c" });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        const canvasHost = previewHost({
            "--charts-series-a-color": "#ff0000",
            "--charts-series-b-color": "#008000",
            "--charts-line-width": "2",
        });
        const canvas = fakeCanvas();
        const painter = createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: canvasHost.host,
        });
        // the exact frame: a rectangle per stretch of ink (and the clip)
        const stretches = canvas.named("rect").length - 1;
        expect(stretches).toBeGreaterThan(1000);
        const tops = canvas
            .named("rect")
            .slice(1)
            .map((call) => call.args as number[]);
        canvas.clear();
        element.dispatchEvent(input("wheel", { clientX: 500, deltaY: -20 }));
        fake.frame();
        const stats = painter.get("paint-stats");
        expect(stats.previewing).toBe(true);
        expect(stats.restamps).toBe(1);
        // no picture stretched: the ink of the last frame stamped again, each line in its colour
        expect(canvas.named("drawImage")).toHaveLength(0);
        const stamped = canvas
            .named("fillRect")
            .map((call) => call.args as number[]);
        expect(stamped.length).toBeGreaterThan(0);
        // stretches landing on the same device columns became one rectangle
        expect(stamped.length).toBeLessThanOrEqual(stretches);
        expect(
            new Set(canvas.named("fillRect").map((call) => call.fillStyle)),
        ).toEqual(new Set(["#ff0000", "#008000"]));
        const columns = new Map<number, number[][]>();
        for (const stamp of stamped) {
            const [x, , width] = stamp as [number, number, number];
            // whole device pixel columns, at least one wide
            expect(x % 1).toBe(0);
            expect(width % 1).toBe(0);
            expect(width).toBeGreaterThanOrEqual(1);
            columns.set(x, [...(columns.get(x) ?? []), stamp]);
        }
        const s = Math.exp(20 * 0.0015);
        for (const [x0, y0, width0, height0] of tops as [
            number,
            number,
            number,
            number,
        ][]) {
            // moved about the pointer (x = 500) to the device column its middle lands in
            const x = Math.floor(500 + (x0 + width0 / 2 - 500) * s);
            // the values did not zoom: the same ink down the column, the stroke as wide
            const covers = (columns.get(x) ?? []).some(
                ([, y, , height]) =>
                    (y as number) <= y0 + 1e-4 &&
                    (y as number) + (height as number) >= y0 + height0 - 1e-4,
            );
            expect(covers).toBe(true);
        }
        // a pan step changes no scale: the picture is moved, exactly
        canvas.clear();
        canvasHost.frame();
        canvasHost.frame();
        expect(painter.get("paint-stats").previewing).toBe(false);
    });

    it("keeps whether a colour is opaque for the last exact frame only, not every colour it saw", () => {
        const { model, data } = createFixture(20_000);
        model.run("series.remove", { seriesId: "c" });
        model.run("series.remove", { seriesId: "b" });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        const canvasHost = previewHost({ "--charts-series-a-color": "ink-1" });
        // a colour the context keeps as it is: whether it is opaque is read back (counted)
        const parsed: string[] = [];
        const host = {
            ...canvasHost.host,
            parseColor: (value: string) => {
                parsed.push(value);
                return [255, 0, 0, 1] as const;
            },
        };
        const canvas = fakeCanvas();
        createCanvasPainter({ engine, model, canvas: canvas.canvas, host });
        /** a zoom step (a re-stamp of the last exact frame) */
        const wheel = () => {
            element.dispatchEvent(
                input("wheel", { clientX: 500, deltaY: -20 }),
            );
            fake.frame();
        };
        /** a zoom step, then the exact frame at rest */
        const step = () => {
            wheel();
            canvasHost.frame();
            canvasHost.frame();
        };
        const theme = (color: string) => {
            canvasHost.changeTheme({ "--charts-series-a-color": color });
            canvasHost.frame();
        };
        wheel();
        wheel();
        canvasHost.frame();
        canvasHost.frame();
        // read once for the frame, though re-stamped twice
        expect(parsed.filter((value) => value === "ink-1")).toHaveLength(1);
        for (let n = 2; n <= 5; n++) {
            theme(`ink-${n}`);
            step();
        }
        theme("ink-1");
        step();
        // the first colour was not kept through the others: read again for its new frame
        expect(parsed.filter((value) => value === "ink-1")).toHaveLength(2);
    });

    it("stretches the picture when it is more than downsampled lines (an area's fill)", () => {
        const { model, data } = createFixture(20_000);
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        const canvas = fakeCanvas();
        const painter = createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: previewHost({ ...STYLE }).host,
        });
        canvas.clear();
        element.dispatchEvent(input("wheel", { clientX: 500, deltaY: -20 }));
        fake.frame();
        expect(painter.get("paint-stats").previews).toBe(1);
        expect(painter.get("paint-stats").restamps).toBe(0);
        expect(canvas.named("drawImage")).toHaveLength(1);
    });

    it("never previews without an off-page canvas, or when turned off", () => {
        const { model, data } = createFixture();
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        const element = fakeElement();
        engine.adapter.attach(element);
        const plain = createCanvasPainter({
            engine,
            model,
            canvas: fakeCanvas().canvas,
            host: fakeCanvasHost({ ...STYLE }).host,
        });
        const off = createCanvasPainter({
            engine,
            model,
            canvas: fakeCanvas().canvas,
            host: previewHost({ ...STYLE }).host,
            preview: false,
        });
        element.dispatchEvent(input("wheel", { clientX: 500, deltaY: -20 }));
        fake.frame();
        expect(plain.get("paint-stats").previews).toBe(0);
        expect(off.get("paint-stats").previews).toBe(0);
    });
});

/** Two clusters of `points` square points each, on a 200 × 100 plot. */
function dense(points: number, options: { levelOfDetail?: boolean } = {}) {
    const data = createChartData();
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [
                { id: "a", kind: "scatter", xAxisId: "x", yAxisId: "y" },
                { id: "b", kind: "scatter", xAxisId: "x", yAxisId: "y" },
            ],
        },
        { data },
    );
    let seed = 3;
    const next = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
    for (const [id, centre] of [
        ["a", 40],
        ["b", 60],
    ] as const) {
        const x = new Float64Array(points).map(
            () => centre + (next() + next() + next() - 1.5) * 30,
        );
        const y = new Float64Array(points).map(
            () => 50 + (next() + next() + next() - 1.5) * 30,
        );
        data.set(id, { x, y }, { sorted: false });
    }
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    // a 1000 × 400 element, insets leaving a 200 × 100 plot
    engine.adapter.setLayout({
        insets: { top: 150, bottom: 150, start: 400, end: 400 },
    });
    engine.adapter.attach(fakeElement());
    const canvas = fakeCanvas({ pixels: true });
    const painter = createCanvasPainter({
        engine,
        model,
        canvas: canvas.canvas,
        host: fakeCanvasHost({
            "--charts-series-a-color": "#ff0000",
            "--charts-series-b-color": "#0000ff",
            "--charts-point-size": "1",
            "--charts-unselected-opacity": "0.25",
        }).host,
        ...options,
    });
    const pixels = () =>
        (
            canvas.named("putImageData").at(-1)?.args[0] as
                | { data: Uint8ClampedArray }
                | undefined
        )?.data ?? new Uint8ClampedArray();
    return { model, data, engine, painter, pixels };
}

describe("level of detail", () => {
    it("aggregates points that outnumber the plot's pixels, painting the same pixels", () => {
        const lod = dense(15_000);
        const exact = dense(15_000, { levelOfDetail: false });
        expect(lod.painter.get("paint-stats").densityCells).toBeGreaterThan(0);
        expect(exact.painter.get("paint-stats").densityCells).toBe(0);
        expect(
            Buffer.from(lod.pixels()).equals(Buffer.from(exact.pixels())),
        ).toBe(true);
        // fewer points than pixels: drawn point by point
        expect(dense(5000).painter.get("paint-stats").densityCells).toBe(0);
    });

    it("leaves hit-testing, selection and the keyboard on the real points", () => {
        const { engine, model, data, painter } = dense(15_000);
        expect(painter.get("paint-stats").densityCells).toBeGreaterThan(0);
        const view = engine.get("view");
        engine.run("hover-at", { x: 512.3, y: 207.9 });
        const target = engine.get("hover")?.target;
        expect(target).toBeDefined();
        // the hit is the nearest real point, with its own values and pixels
        let best = { id: "", index: -1, distance: Number.POSITIVE_INFINITY };
        for (const series of view.series) {
            const stored = data.get(series.seriesId);
            const x = view.axisBy.x?.scale;
            const y = view.axisBy.y?.scale;
            if (!stored || !x || x.kind === "band" || !y || y.kind === "band")
                continue;
            for (let i = 0; i < stored.length; i++) {
                const d = Math.hypot(
                    x.map(stored.x[i] as number) - 512.3,
                    y.map(stored.y[i] as number) - 207.9,
                );
                if (d < best.distance)
                    best = { id: series.seriesId, index: i, distance: d };
            }
        }
        expect(target?.seriesId).toBe(best.id);
        expect(target?.index).toBe(best.index);
        expect(target?.x).toBe(data.get(best.id)?.x[best.index]);
        // a click selects that real point
        model.run("selection.set", {
            points: [{ seriesId: best.id, index: best.index }],
        });
        expect(model.get("selection")).toEqual([
            { seriesId: best.id, index: best.index },
        ]);
        // the keyboard walks real points too
        engine.run("key", { key: "ArrowRight" });
        engine.run("key", { key: "Enter" });
        const focused = engine.get("focused-point");
        expect(focused).not.toBeNull();
        if (focused) {
            expect(focused.x).toBe(
                data.get(focused.seriesId)?.x[focused.index],
            );
            expect(focused.y).toBe(
                data.get(focused.seriesId)?.y[focused.index],
            );
        }
    });

    it("counts the points per pixel, a series at a time, while a selection fades some series (translucent)", () => {
        const { model, painter } = dense(15_000);
        const opaque = painter.get("paint-stats").densityCells;
        model.run("selection.set", { points: [{ seriesId: "a", index: 0 }] });
        // each series has its own cells now: at least the cells of them together
        expect(painter.get("paint-stats").densityCells).toBeGreaterThanOrEqual(
            opaque,
        );
    });
});

describe("downsampled lines", () => {
    it("are filled as the ink of their stroke per pixel column, not stroked", () => {
        const { model, data } = createFixture(20_000);
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        engine.adapter.attach(fakeElement());
        const canvas = fakeCanvas();
        createCanvasPainter({
            engine,
            model,
            canvas: canvas.canvas,
            host: fakeCanvasHost({ ...STYLE }).host,
        });
        expect(
            engine.get("view").series.every((series) => series.downsampled),
        ).toBe(true);
        expect(canvas.named("stroke")).toHaveLength(0);
        // two lines and an area's edge as envelopes, the area's own fill
        expect(canvas.named("fill")).toHaveLength(4);
        // per line (and the area's edge), a rectangle per stretch of each half-pixel column of the
        // 940 px plot (the clip is one more); only the area's own fill is a path of its points
        expect(canvas.named("moveTo")).toHaveLength(1);
        const rects = canvas.named("rect").length;
        expect(rects).toBeGreaterThan(3 * 2 * 900);
        expect(rects).toBeLessThan(3 * 4 * 940);
    });
});
