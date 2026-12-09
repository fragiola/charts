// A series a layout places names no axes.
import { describe, expect, it } from "vitest";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { validateChart } from "../../src/model/validate-chart.ts";

describe("series a layout places", () => {
    it("need no axes, while a cartesian kind still requires both", () => {
        expect(
            validateChart({
                version: 1,
                axes: [],
                series: [{ id: "p", kind: "layout" }],
            }),
        ).toEqual([]);
        expect(
            validateChart({
                version: 1,
                axes: [],
                series: [{ id: "l", kind: "line" }],
            }).map((issue) => [issue.path, issue.message]),
        ).toEqual([
            ["/series/0/xAxisId", "is required for a line series"],
            ["/series/0/yAxisId", "is required for a line series"],
        ]);
    });

    it("are stored with empty axis ids and saved without them", () => {
        const model = createChartModel({
            version: 1,
            axes: [],
            series: [{ id: "p", kind: "layout" }],
        });
        expect(model.get("series-by", { id: "p" })).toMatchObject({
            xAxisId: "",
            yAxisId: "",
        });
        const saved = model.get("chart-json");
        expect(saved.series[0]).toEqual({
            id: "p",
            kind: "layout",
            hidden: false,
        });
        expect(() => createChartModel(saved)).not.toThrow();
    });

    it("the kinds and fields of the families v1 does not ship are not in the document", () => {
        for (const kind of ["pie", "candlestick", "treemap"]) {
            expect(
                validateChart({
                    version: 1,
                    axes: [],
                    series: [{ id: "s", kind }],
                }).map((issue) => issue.path),
            ).toEqual(["/series/0/kind"]);
        }
        expect(
            validateChart({
                version: 1,
                axes: [],
                series: [],
                camera: { yaw: 0, pitch: 0, distance: 1, target: [0, 0, 0] },
            }).map((issue) => issue.path),
        ).toEqual(["/camera"]);
    });
});
