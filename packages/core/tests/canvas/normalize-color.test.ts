// A CSS colour as RGBA (Issue #13): parsed where the context normalizes it, read back from a
// pixel where it keeps it in another space (a theme in oklch stays on the raster paths).
import { describe, expect, it } from "vitest";
import type { CanvasDrawingContext } from "../../src/canvas/canvas-host.ts";
import { normalizeColor } from "../../src/canvas/normalize-color.ts";

/** A context that normalizes like a browser's: known names to hex, oklch kept, the rest refused. */
function context(pixel: readonly number[] = [0, 0, 0, 0]) {
    let fill = "#000000";
    let reads = 0;
    const known: Record<string, string> = {
        red: "#ff0000",
        canvastext: "#ffffff",
        "rgb(1 2 3 / 50%)": "rgba(1, 2, 3, 0.5)",
        "rgb(1, 2, 3)": "#010203",
    };
    const target = {
        get fillStyle() {
            return fill;
        },
        set fillStyle(value: string) {
            const key = value.trim().toLowerCase();
            if (key in known) fill = known[key] as string;
            else if (/^#[0-9a-f]{6}$/.test(key)) fill = key;
            else if (key.startsWith("oklch(")) fill = key;
        },
        clearRect: () => {},
        fillRect: () => {},
        getImageData: () => {
            reads++;
            return { data: Uint8ClampedArray.from(pixel) };
        },
    };
    return {
        context: target as unknown as CanvasDrawingContext,
        reads: () => reads,
    };
}

describe("normalizeColor", () => {
    it("parses what the context normalizes to RGB, a system colour included, reading no pixel", () => {
        const fake = context();
        expect(normalizeColor(fake.context, "red")).toEqual([255, 0, 0, 1]);
        expect(normalizeColor(fake.context, "CanvasText")).toEqual([
            255, 255, 255, 1,
        ]);
        expect(normalizeColor(fake.context, "rgb(1 2 3 / 50%)")).toEqual([
            1, 2, 3, 0.5,
        ]);
        expect(fake.reads()).toBe(0);
    });

    it("reads a colour the context keeps in another space back from a pixel", () => {
        const fake = context([0, 113, 223, 255]);
        expect(normalizeColor(fake.context, "oklch(0.55 0.2 250)")).toEqual([
            0, 113, 223, 1,
        ]);
        expect(fake.reads()).toBe(1);
        const translucent = context([10, 20, 30, 51]);
        expect(
            normalizeColor(translucent.context, "oklch(0.5 0.1 20 / 0.2)")?.[3],
        ).toBeCloseTo(0.2);
    });

    it("says so when the context refuses the value", () => {
        const fake = context();
        expect(
            normalizeColor(fake.context, "light-dark(#000, #fff)"),
        ).toBeUndefined();
        expect(normalizeColor(fake.context, "")).toBeUndefined();
        expect(fake.reads()).toBe(0);
    });

    it("takes the colour its own probe value is, however it is written", () => {
        const fake = context();
        expect(normalizeColor(fake.context, "rgb(1, 2, 3)")).toEqual([
            1, 2, 3, 1,
        ]);
        expect(normalizeColor(fake.context, "#010203")).toEqual([1, 2, 3, 1]);
        expect(normalizeColor(fake.context, "nonsense")).toBeUndefined();
    });
});
