// A tick label beside its axis' edge, away from the plot (Epic #43).
import { describe, expect, it } from "vitest";
import { tickLabelPlace } from "../../src/geometry/tick-label-place.ts";

describe("tickLabelPlace", () => {
    it("centres an x axis' labels and hangs them under a bottom axis", () => {
        expect(
            tickLabelPlace({
                dimension: "x",
                edge: "bottom",
                direction: "ltr",
                offset: 8,
                lines: 2,
            }),
        ).toEqual({
            x: 0,
            y: 8,
            textAnchor: "middle",
            dominantBaseline: "hanging",
            firstLine: 0,
            lineHeight: 1.2,
        });
    });

    it("ends a start axis' labels at the axis, lines around the tick, mirrored in rtl", () => {
        const place = tickLabelPlace({
            dimension: "y",
            edge: "start",
            direction: "rtl",
            offset: 6,
            lines: 3,
        });
        expect(place).toMatchObject({
            x: 6,
            y: 0,
            textAnchor: "end",
            dominantBaseline: "middle",
        });
        expect(place.firstLine).toBeCloseTo(-1.2);
    });

    it("runs a top axis' lines up to the edge", () => {
        const place = tickLabelPlace({
            dimension: "x",
            edge: "top",
            direction: "ltr",
            offset: 8,
            lines: 2,
        });
        expect(place.y).toBe(-8);
        expect(place.dominantBaseline).toBe("auto");
        expect(place.firstLine).toBeCloseTo(-1.2);
    });
});
