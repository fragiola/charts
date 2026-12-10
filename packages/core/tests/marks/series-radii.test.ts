import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { seriesRadii } from "../../src/marks/series-radii.ts";

const RANGE = [0, 10] as const;

describe("seriesRadii", () => {
    it("is the same array while the series and the scale are the same", () => {
        const data = createChartData();
        data.set(
            "a",
            {
                x: new Float64Array([1, 2]),
                y: new Float64Array([1, 2]),
                fields: { size: new Float64Array([4, 1]) },
            },
            { sorted: false },
        );
        const stored = data.get("a");
        if (!stored?.fields?.size) throw new Error("no series");
        const radii = seriesRadii(stored, stored.fields.size, 4, RANGE);
        expect([...radii]).toEqual([10, 5]);
        expect(seriesRadii(stored, stored.fields.size, 4, RANGE)).toBe(radii);
        // another scale: other radii
        expect([...seriesRadii(stored, stored.fields.size, 16, RANGE)]).toEqual(
            [5, 2.5],
        );
    });

    it("follows a stream: appended points, an updated last point and a dropped head", () => {
        const data = createChartData({ maxLength: 3 });
        data.set(
            "a",
            {
                x: new Float64Array([1, 2]),
                y: new Float64Array([1, 2]),
                fields: { size: new Float64Array([4, 1]) },
            },
            { sorted: false },
        );
        const read = () => {
            const stored = data.get("a");
            if (!stored?.fields?.size) throw new Error("no series");
            return [...seriesRadii(stored, stored.fields.size, 4, RANGE)];
        };
        expect(read()).toEqual([10, 5]);
        data.append("a", { x: [3], y: [3], fields: { size: [0] } });
        expect(read()).toEqual([10, 5, 0]);
        data.update("a", { x: 3, y: 3, fields: { size: 4 } });
        expect(read()).toEqual([10, 5, 10]);
        // past maxLength: the head goes
        data.append("a", { x: [4, 5], y: [4, 5], fields: { size: [1, 4] } });
        expect(read()).toEqual([10, 5, 10]);
        for (let i = 0; i < 100; i++) {
            data.append("a", { x: [6 + i], y: [0], fields: { size: [i % 5] } });
        }
        expect(read()).toEqual(
            // (pixels as float32)
            [97, 98, 99].map((i) => Math.fround(10 * Math.sqrt((i % 5) / 4))),
        );
    });
});
