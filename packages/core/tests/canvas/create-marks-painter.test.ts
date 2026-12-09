import { describe, expect, it } from "vitest";
import { createMarksPainter } from "../../src/canvas/create-marks-painter.ts";
import { traceMark } from "../../src/canvas/trace-mark.ts";
import {
    fakeCanvas,
    fakeCanvasHost,
    fakeContext,
} from "../fixtures/fake-canvas.ts";
import { testChart, values } from "../fixtures/layout-views.ts";

/** three bars and their dots: the test layout over one series */
const bars = () => testChart({ share: values(1, 1, 2) });

describe("the marks painter", () => {
    it("draws a layout's marks in batches of one look, at the pixel ratio", () => {
        const { engine, data } = bars();
        const canvas = fakeCanvas();
        const canvasHost = fakeCanvasHost();
        const big = { fill: "red" };
        const small = { fill: "blue", stroke: "white", lineWidth: 2 };
        const painter = createMarksPainter({
            engine,
            canvas: canvas.canvas,
            host: canvasHost.host,
            style: (mark) => (mark.value > 1 ? big : small),
        });
        expect([canvas.canvas.width, canvas.canvas.height]).toEqual([
            1000, 400,
        ]);
        // points 0 and 1 share a look: one path for their bars and dots; point 2 another
        expect(painter.get("paint-stats")).toMatchObject({
            paints: 1,
            marks: 6,
            batches: 2,
        });
        const fills = canvas.named("fill");
        expect(fills.map((call) => call.fillStyle)).toEqual(["blue", "red"]);
        expect(canvas.named("stroke")).toHaveLength(1);
        expect(canvas.named("rect")).toHaveLength(3);
        expect(canvas.named("arc")).toHaveLength(3);
        // a data change repaints; a hover does not
        canvas.clear();
        data.set("share", values(1, 3));
        expect(painter.get("paint-stats").paints).toBe(2);
        painter.destroy();
        data.set("share", values(1));
        expect(painter.get("paint-stats").paints).toBe(2);
    });

    it("answers a wrong action or payload with a result, and paints nothing for it", () => {
        const { engine } = bars();
        const painter = createMarksPainter({
            engine,
            canvas: fakeCanvas().canvas,
            host: fakeCanvasHost().host,
            style: () => ({ fill: "red" }),
        });
        const run = painter.run as (
            action: string,
            payload?: unknown,
        ) => ReturnType<typeof painter.run>;
        expect(run("explode")).toMatchObject({
            ok: false,
            error: { code: "unknown_command" },
        });
        for (const payload of [undefined, null, {}, { style: "red" }]) {
            expect(run("set-style", payload)).toMatchObject({
                ok: false,
                error: { code: "invalid_payload", path: "/style" },
            });
        }
        expect(painter.get("paint-stats").paints).toBe(1);
        expect(run("set-style", { style: () => null })).toEqual({
            ok: true,
            value: null,
        });
        expect(painter.get("paint-stats")).toMatchObject({
            paints: 2,
            marks: 0,
        });
    });

    it("skips the marks the style returns null for", () => {
        const { engine } = bars();
        const canvas = fakeCanvas();
        const red = { fill: "red" };
        const painter = createMarksPainter({
            engine,
            canvas: canvas.canvas,
            host: fakeCanvasHost().host,
            style: (mark) => (mark.index === 0 ? red : null),
        });
        // the first point's bar and dot, one look: one path
        expect(painter.get("paint-stats").batches).toBe(1);
        expect(canvas.named("rect")).toHaveLength(1);
        expect(canvas.named("arc")).toHaveLength(1);
    });

    it("traces every shape type", () => {
        const recorder = fakeContext();
        traceMark(recorder.context, {
            type: "rect",
            x: 0,
            y: 0,
            width: 2,
            height: 3,
        });
        traceMark(recorder.context, { type: "circle", cx: 0, cy: 0, r: 2 });
        traceMark(recorder.context, {
            type: "polygon",
            rings: [Float64Array.of(0, 0, 1, 0, 1, 1)],
        });
        traceMark(recorder.context, {
            type: "polyline",
            points: Float64Array.of(0, 0, 4, 4),
            width: 1,
        });
        traceMark(recorder.context, {
            type: "ribbon",
            x0: 0,
            y0: 10,
            x1: 50,
            y1: 30,
            thickness: 4,
        });
        traceMark(recorder.context, {
            type: "candle",
            x: 0,
            width: 6,
            open: 10,
            high: 2,
            low: 20,
            close: 5,
            style: "candle",
        });
        traceMark(recorder.context, {
            type: "box",
            x: 0,
            width: 8,
            min: 30,
            q1: 20,
            median: 15,
            q3: 10,
            max: 0,
        });
        expect(recorder.named("rect")).toHaveLength(3);
        expect(recorder.named("bezierCurveTo")).toHaveLength(2);
        // the ribbon's top edge starts half its thickness above its source centre
        expect(
            recorder.named("moveTo").find((call) => call.args[1] === 8)?.args,
        ).toEqual([0, 8]);
        // an empty rect and a zero-radius circle draw nothing
        recorder.clear();
        traceMark(recorder.context, {
            type: "rect",
            x: 0,
            y: 0,
            width: 0,
            height: 3,
        });
        traceMark(recorder.context, { type: "circle", cx: 0, cy: 0, r: 0 });
        expect(recorder.calls).toEqual([]);
    });
});
