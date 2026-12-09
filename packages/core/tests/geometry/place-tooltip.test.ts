// A tooltip beside its anchor: the side asked for, flipped when it does not fit, and always
// inside the bounds (Issue #17: no CSS translate needed to offset or flip it).
import { describe, expect, it } from "vitest";
import { placeTooltip } from "../../src/geometry/place-tooltip.ts";

const bounds = { x: 40, y: 10, width: 400, height: 200 };
const size = { width: 100, height: 40 };

describe("placeTooltip", () => {
    it("opens on the side asked for, centred on the anchor, at the offset", () => {
        expect(
            placeTooltip({
                anchor: { x: 100, y: 100 },
                size,
                bounds,
                side: "right",
                offset: 8,
            }),
        ).toEqual({ x: 108, y: 80, side: "right", align: "center" });
        expect(
            placeTooltip({
                anchor: { x: 200, y: 100 },
                size,
                bounds,
                side: "top",
                offset: 8,
            }),
        ).toEqual({ x: 150, y: 52, side: "top", align: "center" });
    });

    it("defaults to the right side, centred, 8 pixels from the anchor (the parts' default too)", () => {
        expect(
            placeTooltip({ anchor: { x: 100, y: 100 }, size, bounds }),
        ).toEqual({ x: 108, y: 80, side: "right", align: "center" });
    });

    it("aligns its start or its end on the anchor", () => {
        const at = { anchor: { x: 100, y: 100 }, size, bounds };
        expect(placeTooltip({ ...at, align: "start" }).y).toBe(100);
        expect(placeTooltip({ ...at, align: "end" }).y).toBe(60);
        expect(placeTooltip({ ...at, side: "bottom", align: "start" }).x).toBe(
            100,
        );
        expect(placeTooltip({ ...at, side: "bottom", align: "end" }).x).toBe(
            40,
        );
    });

    it("flips to the opposite side when it does not fit and fits better there", () => {
        const placed = placeTooltip({
            anchor: { x: 400, y: 100 },
            size,
            bounds,
            side: "right",
            offset: 8,
        });
        expect(placed).toEqual({
            x: 292,
            y: 80,
            side: "left",
            align: "center",
        });
        expect(
            placeTooltip({
                anchor: { x: 200, y: 30 },
                size,
                bounds,
                side: "top",
                offset: 8,
            }).side,
        ).toBe("bottom");
    });

    it("keeps the side when the opposite one is worse, and stays in the bounds", () => {
        // 60 px wide bounds: neither side fits a 100 px tooltip; the right has more room
        const narrow = { x: 0, y: 0, width: 60, height: 200 };
        const placed = placeTooltip({
            anchor: { x: 20, y: 100 },
            size,
            bounds: narrow,
            side: "right",
        });
        expect(placed.side).toBe("right");
        // larger than the bounds: its start edge stays inside
        expect(placed.x).toBe(0);
    });

    it("moves along its side to stay inside the bounds", () => {
        expect(
            placeTooltip({ anchor: { x: 100, y: 15 }, size, bounds }).y,
        ).toBe(10);
        expect(
            placeTooltip({ anchor: { x: 100, y: 205 }, size, bounds }).y,
        ).toBe(170);
        expect(
            placeTooltip({
                anchor: { x: 45, y: 100 },
                size,
                bounds,
                side: "bottom",
            }).x,
        ).toBe(40);
    });
});
