// The hover over a scatter series that grows: the points appended since its grid was made are
// found (and the last point where `update` moved it), with the grid kept.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { AxisView } from "../../src/engine/engine-types.ts";
import { scatterIndexOf } from "../../src/engine/hover-at.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import type { LinearScale } from "../../src/scale/create-linear-scale.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const SCATTER: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear", extent: [0, 100] },
        { id: "y", dimension: "y", scale: "linear", extent: [0, 100] },
    ],
    series: [{ id: "s", kind: "scatter", xAxisId: "x", yAxisId: "y" }],
};

function setup(maxLength?: number) {
    const data = createChartData();
    data.set(
        "s",
        { x: [10, 20, 30], y: [10, 20, 30] },
        { sorted: false, ...(maxLength ? { maxLength } : {}) },
    );
    const model = createChartModel(SCATTER, { extentOf: dataExtentOf(data) });
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.attach(fakeElement());
    const target = (x: number, y: number) => {
        const [xAxis, yAxis] = engine.get("view").axes as [AxisView, AxisView];
        engine.run("hover-at", {
            x: (xAxis.scale as LinearScale).map(x),
            y: (yAxis.scale as LinearScale).map(y),
        });
        return engine.get("hover")?.target?.index;
    };
    return { data, engine, target };
}

describe("the hover over a growing scatter series", () => {
    it("finds the appended points without making the grid again", () => {
        const { data, target } = setup();
        expect(target(20, 20)).toBe(1);
        const base = data.get("s");
        const grid = scatterIndexOf(base as never);
        expect(grid.built).toBe(true);
        data.append("s", { x: [70, 5], y: [70, 90] });
        expect(target(70, 70)).toBe(3);
        expect(target(5, 90)).toBe(4);
        expect(target(20, 20)).toBe(1);
        expect(target(50, 5)).toBeUndefined();
        // the new snapshot has no grid of its own: the earlier one answered
        expect(scatterIndexOf(data.get("s") as never).built).toBe(false);
    });

    it("finds the last point where update moved it, and not where it was", () => {
        const { data, target } = setup();
        expect(target(30, 30)).toBe(2);
        data.update("s", { x: 80, y: 15 });
        expect(target(80, 15)).toBe(2);
        expect(target(30, 30)).toBeUndefined();
        data.append("s", { x: [30], y: [30] });
        data.update("s", { x: 31, y: 31 });
        expect(target(31, 31)).toBe(3);
        expect(target(80, 15)).toBe(2);
        // an update in place, with the grid of an earlier snapshot of the same arrays
        data.append("s", { x: [40], y: [40] });
        expect(target(40, 40)).toBe(4);
        data.update("s", { x: 90, y: 90 });
        expect(target(40, 40)).toBeUndefined();
        expect(target(90, 90)).toBe(4);
    });

    it("answers by the data as it is after the head was dropped", () => {
        const { data, target } = setup(3);
        expect(target(10, 10)).toBe(0);
        data.append("s", { x: [60], y: [60] });
        expect(target(10, 10)).toBeUndefined();
        expect(target(20, 20)).toBe(0);
        expect(target(60, 60)).toBe(2);
    });
});
