// The ticks of a linear axis follow its length (Issue #34): a wide axis has more of them, about
// one per 80 px along x and 40 px along y, never denser than a narrow one.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";

function spacings(width: number, height: number, domain: [number, number]) {
    const data = createChartData();
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear", extent: domain },
                { id: "y", dimension: "y", scale: "linear", extent: domain },
            ],
            series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
        },
        { data },
    );
    data.set("a", { x: domain, y: domain });
    const engine = createChartEngine({ model, data });
    engine.run("measure", { width, height });
    const view = engine.get("view");
    const gaps = (axisId: string) => {
        const ticks = view.axisBy[axisId]?.ticks ?? [];
        return ticks
            .slice(1)
            .map((tick, i) =>
                Math.abs(tick.position - (ticks[i]?.position ?? 0)),
            );
    };
    return { x: gaps("x"), y: gaps("y") };
}

describe("the density of linear ticks", () => {
    it("is about the same on a wide axis as on a narrow one", () => {
        for (const domain of [
            [0, 7],
            [0, 100],
            [-3.2, 57],
            [0, 1_234_567],
        ] as [number, number][]) {
            for (const size of [400, 1200, 4000]) {
                const { x, y } = spacings(size, size, domain);
                expect(x.length).toBeGreaterThanOrEqual(2);
                expect(Math.min(...x)).toBeGreaterThanOrEqual(50);
                expect(Math.max(...x)).toBeLessThanOrEqual(130);
                expect(Math.min(...y)).toBeGreaterThanOrEqual(25);
                expect(Math.max(...y)).toBeLessThanOrEqual(65);
            }
        }
    });
});
