// The crosshair painter (Issue #11, cause A): the hover drawn on its own canvas, straight from the
// engine, clearing only what it drew; sized by the view and the device pixel ratio.
import { describe, expect, it } from "vitest";
import { createCrosshairPainter } from "../../src/canvas/create-crosshair-painter.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { createFixture } from "../fixtures/chart.ts";
import { fakeCanvas, fakeCanvasHost } from "../fixtures/fake-canvas.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

/** The fixture's engine (1000 × 400, plot x 50..990, y 10..370) and a crosshair painter. */
function setup(
    options: {
        lines?: "x" | "y" | "both" | "none";
        marker?: boolean;
        style?: Record<string, string>;
        paint?: boolean;
    } = {},
) {
    const { model, data } = createFixture();
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS });
    engine.adapter.attach(fakeElement());
    const canvasHost = fakeCanvasHost({
        "--charts-crosshair-color": "red",
        ...options.style,
    });
    const canvas = fakeCanvas();
    const painted: unknown[] = [];
    const painter = createCrosshairPainter({
        engine,
        canvas: canvas.canvas,
        host: canvasHost.host,
        ...(options.lines ? { lines: options.lines } : {}),
        ...(options.marker !== undefined ? { marker: options.marker } : {}),
        ...(options.paint
            ? { paint: (_context, state) => painted.push(state) }
            : {}),
    });
    return { model, engine, fake, canvasHost, canvas, painter, painted };
}

describe("the crosshair painter", () => {
    it("sizes its canvas to the view and draws nothing with no hover", () => {
        const { canvas, painter, canvasHost } = setup();
        expect(canvas.canvas.width).toBe(1000);
        expect(canvas.canvas.height).toBe(400);
        expect(canvas.named("stroke")).toHaveLength(0);
        // no hover: the tokens were not even read
        expect(canvasHost.reads()).toBe(0);
        expect(painter.get("paint-stats").paints).toBe(1);
    });

    it("draws a line through the hovered point and a ring on it, in the listener", () => {
        const { engine, canvas, painter } = setup();
        engine.run("hover-at", { x: 520, y: 190 });
        const target = engine.get("hover")?.target;
        if (!target) throw new Error("no target");
        // no frame was run: the paint happened in the engine's change
        const [line] = canvas.named("moveTo");
        expect(line?.args[1]).toBe(10);
        expect(Number(line?.args[0])).toBeCloseTo(target.px, 0);
        expect(canvas.named("lineTo")[0]?.args[1]).toBe(370);
        expect(canvas.named("stroke").map((call) => call.strokeStyle)).toEqual([
            "red",
            "red",
        ]);
        const [ring] = canvas.named("arc");
        expect(ring?.args.slice(0, 3)).toEqual([target.px, target.py, 4]);
        // clipped to the plot
        expect(canvas.named("rect")[0]?.args).toEqual([50, 10, 940, 360]);
        expect(painter.get("paint-stats").paints).toBe(2);
    });

    it("clears only what it drew, and nothing when the hover did not move", () => {
        const { engine, canvas, painter } = setup();
        engine.run("hover-at", { x: 520, y: 190 });
        canvas.clear();
        const paints = painter.get("paint-stats").paints;
        // a view change that leaves the hover where it is draws nothing
        engine.run("hover-at", { x: 520, y: 190 });
        expect(painter.get("paint-stats").paints).toBe(paints);
        expect(canvas.calls).toHaveLength(0);
        engine.run("hover-at", { x: 700, y: 190 });
        const cleared = canvas.named("clearRect");
        // the old line's strip and the old ring's box, never the whole canvas
        expect(cleared).toHaveLength(2);
        for (const call of cleared) {
            const [, , width, height] = call.args as number[];
            expect((width as number) * (height as number)).toBeLessThan(
                1000 * 400,
            );
        }
        canvas.clear();
        engine.run("clear-hover");
        expect(canvas.named("clearRect")).toHaveLength(2);
        expect(canvas.named("stroke")).toHaveLength(0);
        // and an empty canvas is left alone
        canvas.clear();
        engine.run("clear-hover");
        expect(canvas.calls).toHaveLength(0);
    });

    it("draws the lines it is asked for, and no ring without a point", () => {
        const both = setup({ lines: "both" });
        both.engine.run("hover-at", { x: 520, y: 190 });
        expect(both.canvas.named("moveTo")).toHaveLength(2);
        expect(both.canvas.named("moveTo")[1]?.args[0]).toBe(50);
        expect(both.canvas.named("lineTo")[1]?.args[0]).toBe(990);

        const none = setup({ lines: "none" });
        none.engine.run("hover-at", { x: 520, y: 190 });
        expect(none.canvas.named("moveTo")).toHaveLength(0);
        expect(none.canvas.named("arc")).toHaveLength(1);

        const bare = setup({ marker: false });
        bare.engine.run("hover-at", { x: 520, y: 190 });
        expect(bare.canvas.named("arc")).toHaveLength(0);
    });

    it("reads its look from tokens, once, and again on a theme change", () => {
        const { engine, canvas, canvasHost, painter } = setup({
            style: {
                "--charts-crosshair-width": "2",
                "--charts-crosshair-dash": "3 3",
                "--charts-crosshair-marker-size": "12",
                "--charts-crosshair-marker-color": "blue",
                "--charts-crosshair-marker-fill": "white",
            },
        });
        engine.run("hover-at", { x: 520, y: 190 });
        engine.run("hover-at", { x: 600, y: 190 });
        expect(canvasHost.reads()).toBe(1);
        expect(painter.get("tokens")).toMatchObject({
            color: "red",
            lineWidth: 2,
            dash: [3, 3],
            markerSize: 12,
            markerColor: "blue",
            markerFill: "white",
        });
        expect(canvas.named("setLineDash")[0]?.args).toEqual([[3, 3]]);
        expect(canvas.named("arc").at(-1)?.args[2]).toBe(6);
        expect(canvas.named("fill").at(-1)?.fillStyle).toBe("white");
        expect(canvas.named("stroke").at(-1)?.strokeStyle).toBe("blue");
        canvas.clear();
        canvasHost.changeTheme({ "--charts-crosshair-color": "green" });
        canvasHost.frame();
        expect(canvasHost.reads()).toBe(2);
        expect(canvas.named("stroke")[0]?.strokeStyle).toBe("green");
    });

    it("falls back to the chart's colour, then the element's", () => {
        const { painter } = setup({
            style: { "--charts-crosshair-color": "", "--charts-color": "teal" },
        });
        expect(painter.get("tokens").color).toBe("teal");
        const plain = setup({
            style: { "--charts-crosshair-color": "", color: "navy" },
        });
        expect(plain.painter.get("tokens").color).toBe("navy");
    });

    it("takes a light-dark() colour's branch by the canvas' scheme", () => {
        const { model, data } = createFixture();
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        const painter = createCrosshairPainter({
            engine,
            canvas: fakeCanvas().canvas,
            host: {
                ...fakeCanvasHost({
                    "--charts-crosshair-color": "light-dark(red, blue)",
                }).host,
                colorScheme: () => "dark",
            },
        });
        expect(painter.get("tokens").color).toBe("blue");
    });

    it("follows the device pixel ratio: a new backing store and the same CSS pixels", () => {
        const { engine, canvas, canvasHost } = setup();
        engine.run("hover-at", { x: 520, y: 190 });
        canvas.clear();
        canvasHost.setRatio(2);
        // painted on the next frame, not in the media query's callback
        expect(canvas.canvas.width).toBe(1000);
        canvasHost.frame();
        expect(canvas.canvas.width).toBe(2000);
        expect(canvas.canvas.height).toBe(800);
        expect(canvas.named("setTransform")[0]?.args).toEqual([
            2, 0, 0, 2, 0, 0,
        ]);
        // the crosshair is drawn again on the new store
        expect(canvas.named("stroke")).toHaveLength(2);
        canvasHost.setRatio(1.5);
        canvasHost.frame();
        expect(canvas.canvas.width).toBe(1500);
    });

    it("clips its lines to the plot and not its marker: a point on the plot's edge keeps its whole ring", () => {
        const { engine, canvas } = setup({ lines: "both" });
        engine.run("hover-at", { x: 520, y: 190 });
        const names = canvas.calls.map((call) => call.name);
        const clip = names.indexOf("clip");
        const lines = names.lastIndexOf("stroke", names.indexOf("arc"));
        const ring = names.indexOf("arc");
        expect(clip).toBeGreaterThan(-1);
        expect(lines).toBeGreaterThan(clip);
        // the clip is let go between the lines and the ring
        const between = names.slice(lines, ring);
        expect(between).toContain("restore");
        expect(names.slice(ring)).not.toContain("clip");
    });

    it("takes the canvas' own device size, where the host tells it", () => {
        const { engine, canvas, canvasHost } = setup();
        canvasHost.setRatio(1.5);
        canvasHost.frame();
        engine.run("hover-at", { x: 520, y: 190 });
        canvas.clear();
        canvasHost.setDeviceSize(1501, 600);
        expect(canvas.canvas.width).toBe(1501);
        // the crosshair is drawn again on the new store, in the same turn
        expect(canvas.named("stroke")).toHaveLength(2);
    });

    it("follows the chart's size, down to none and back", () => {
        const { engine, fake, canvas } = setup();
        engine.run("hover-at", { x: 520, y: 190 });
        fake.resize({ width: 0, height: 0 });
        expect(canvas.canvas.width).toBe(0);
        expect(canvas.canvas.height).toBe(0);
        fake.resize({ width: 500, height: 300 });
        expect(canvas.canvas.width).toBe(500);
        engine.run("hover-at", { x: 200, y: 100 });
        expect(canvas.named("stroke").length).toBeGreaterThan(0);
    });

    it("hands the hover to a paint function instead", () => {
        const { engine, canvas, painted } = setup({ paint: true });
        engine.run("hover-at", { x: 520, y: 190 });
        expect(painted).toHaveLength(1);
        expect(painted[0]).toMatchObject({
            hover: engine.get("hover"),
            plot: { x: 50, y: 10, width: 940, height: 360 },
            pixelRatio: 1,
        });
        expect(canvas.named("arc")).toHaveLength(0);
    });

    it("stops listening and clears its canvas when destroyed", () => {
        const { engine, canvas, canvasHost, painter } = setup();
        engine.run("hover-at", { x: 520, y: 190 });
        painter.destroy();
        expect(canvas.named("clearRect").at(-1)?.args).toEqual([
            0, 0, 1000, 400,
        ]);
        expect(canvasHost.listeners()).toBe(0);
        canvas.clear();
        engine.run("hover-at", { x: 700, y: 190 });
        expect(canvas.calls).toHaveLength(0);
    });

    it("answers an unknown action, never a throw", () => {
        const { painter } = setup();
        expect(painter.run("repaint").ok).toBe(true);
        expect(painter.run("refresh-tokens").ok).toBe(true);
        expect(painter.run("explode" as never).ok).toBe(false);
    });
});
