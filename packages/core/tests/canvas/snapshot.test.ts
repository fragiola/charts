// A painter's `snapshot()` (`@fragiola/charts/export`): the canvas read through the host's
// `createImageBitmap`, after a change not drawn yet is drawn; a host without it rejects.
import { describe, expect, it } from "vitest";
import { createCanvasPainter } from "../../src/canvas/create-canvas-painter.ts";
import { createCrosshairPainter } from "../../src/canvas/create-crosshair-painter.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { createFixture } from "../fixtures/chart.ts";
import { fakeCanvas, fakeCanvasHost } from "../fixtures/fake-canvas.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

function setup() {
    const { model, data } = createFixture();
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({
        insets: { top: 10, bottom: 30, start: 50, end: 10 },
    });
    engine.adapter.attach(fakeElement());
    const page = fakeCanvasHost({ "--charts-series-a-color": "red" });
    const read: unknown[] = [];
    const bitmap = { width: 1, height: 1 } as ImageBitmap;
    const host = {
        ...page.host,
        createImageBitmap: (source: ImageBitmapSource) => {
            read.push(source);
            return Promise.resolve(bitmap);
        },
    };
    return { model, data, engine, page, host, read, bitmap };
}

describe("a painter's snapshot", () => {
    it("reads the canvas painter's canvas, a pending change drawn first", async () => {
        const { model, data, engine, page, host, read, bitmap } = setup();
        const canvas = fakeCanvas();
        const painter = createCanvasPainter({
            engine,
            model,
            data,
            canvas: canvas.canvas,
            host,
            preview: false,
        });
        const before = painter.get("paint-stats").paints;
        // a new theme is drawn on the next frame
        page.changeTheme({ "--charts-series-a-color": "blue" });
        expect(page.pendingFrames()).toBe(1);
        const answer = painter.snapshot();
        // drawn in the call, before that frame
        expect(painter.get("paint-stats").paints).toBe(before + 1);
        expect(read).toEqual([canvas.canvas]);
        await expect(answer).resolves.toBe(bitmap);
    });

    it("reads the crosshair painter's canvas", async () => {
        const { engine, host, read, bitmap } = setup();
        const canvas = fakeCanvas();
        const painter = createCrosshairPainter({
            engine,
            canvas: canvas.canvas,
            host,
        });
        await expect(painter.snapshot()).resolves.toBe(bitmap);
        expect(read).toEqual([canvas.canvas]);
    });

    it("rejects when the host cannot copy a canvas", async () => {
        const { model, engine, page } = setup();
        const painter = createCanvasPainter({
            engine,
            model,
            canvas: fakeCanvas().canvas,
            host: page.host,
        });
        await expect(painter.snapshot()).rejects.toThrow(/createImageBitmap/);
    });
});
