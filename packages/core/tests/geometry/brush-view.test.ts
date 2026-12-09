// The brush as drawn, its body's slider and its handles' places (Epic #43).
import { describe, expect, it } from "vitest";
import type { ChartView } from "../../src/engine/engine-types.ts";
import { brushHandlePlace } from "../../src/geometry/brush-handle-place.ts";
import { brushSlider } from "../../src/geometry/brush-slider.ts";
import { brushView, sameBrushView } from "../../src/geometry/brush-view.ts";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";

const plot = { x: 0, y: 0, width: 100, height: 50 };
const axisBy = {
    x: {
        id: "x",
        dimension: "x",
        scale: createLinearScale({ domain: [0, 100], range: [0, 100] }),
    },
} as unknown as ChartView["axisBy"];
const brush = { ranges: [{ axisId: "x", range: [20, 140] as const }] };

describe("brushView", () => {
    it("is a band across the plot, cut at its edge", () => {
        const view = brushView(brush, plot, axisBy);
        expect(view).toMatchObject({ x: 20, y: 0, width: 80, height: 50 });
        expect(view?.ranges).toEqual([
            {
                axisId: "x",
                dimension: "x",
                range: [20, 140],
                start: 20,
                end: 140,
            },
        ]);
        expect(sameBrushView(view, brushView(brush, plot, axisBy))).toBe(true);
    });

    it("is null with no brush, or no range on an axis of the view", () => {
        expect(brushView(null, plot, axisBy)).toBeNull();
        expect(
            brushView(
                { ranges: [{ axisId: "nope", range: [0, 1] }] },
                plot,
                axisBy,
            ),
        ).toBeNull();
    });
});

describe("brushSlider", () => {
    it("moves the lower end from the extent's start to where the range fits", () => {
        const range = brushView(brush, plot, axisBy)?.ranges[0];
        if (!range) throw new Error("no range");
        expect(brushSlider(range, [0, 200], false)).toEqual({
            orientation: "horizontal",
            now: 20,
            min: 0,
            max: 80,
        });
        // on a log axis the range keeps its ends' ratio
        expect(brushSlider(range, [1, 700], true).max).toBe(100);
    });
});

describe("brushHandlePlace", () => {
    it("is drawn at the plot's edge for an end outside the view, with its slider's ends", () => {
        const view = brushView(brush, plot, axisBy);
        const range = view?.ranges[0];
        if (!view || !range) throw new Error("no brush");
        expect(
            brushHandlePlace({
                view,
                range,
                edge: "end",
                plot,
                size: 8,
                extent: [0, 200],
            }),
        ).toEqual({
            value: 140,
            position: 100,
            outside: true,
            min: 0,
            max: 200,
            x: 96,
            y: 0,
            width: 8,
            height: 50,
        });
        const start = brushHandlePlace({
            view,
            range,
            edge: "start",
            plot,
            size: 8,
            extent: undefined,
        });
        expect(start).toMatchObject({
            value: 20,
            position: 20,
            outside: false,
            min: undefined,
        });
    });
});
