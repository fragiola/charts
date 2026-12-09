// The points a series draws as elements, and the selected points wherever they are (Epic #43).
import { describe, expect, it } from "vitest";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import {
    drawnPoints,
    selectedPoints,
} from "../../src/geometry/drawn-points.ts";
import { createFixture } from "../fixtures/chart.ts";
import { createFakeHost } from "../fixtures/fake-host.ts";

function viewOf(points: number) {
    const { model, data } = createFixture(points);
    const engine = createChartEngine({
        model,
        data,
        host: createFakeHost().host,
    });
    engine.run("measure", { width: 1000, height: 400 });
    return { model, data, view: engine.get("view") };
}

describe("drawnPoints", () => {
    it("lists every drawn point with its values and pixels", () => {
        const { data, view } = viewOf(10);
        const series = view.series[0];
        if (!series) throw new Error("no series");
        const points = drawnPoints(series, data, 5000);
        expect(points).toHaveLength(10);
        expect(points[3]).toMatchObject({
            seriesId: "a",
            index: 3,
            x: 3000,
            px: series.points[6],
        });
    });

    it("draws none past `max`, or while the series is downsampled", () => {
        const { data, view } = viewOf(10);
        const series = view.series[0];
        if (!series) throw new Error("no series");
        expect(drawnPoints(series, data, 5)).toEqual([]);
        const big = viewOf(100_000);
        const many = big.view.series[0];
        if (!many) throw new Error("no series");
        expect(many.downsampled).toBe(true);
        expect(drawnPoints(many, big.data, Infinity)).toEqual([]);
    });
});

describe("selectedPoints", () => {
    it("leaves out a point of a hidden series or past its data's end", () => {
        const { data, view } = viewOf(10);
        const points = selectedPoints(
            [
                { seriesId: "a", index: 2 },
                { seriesId: "a", index: 50 },
                { seriesId: "nope", index: 1 },
            ],
            view,
            data,
        );
        expect(points).toHaveLength(1);
        expect(points[0]).toMatchObject({ seriesId: "a", index: 2, x: 2000 });
    });
});
