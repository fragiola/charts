// The level of detail of round and translucent points (Issue #13): a series' points counted per
// device pixel and each pixel blended once paints the picture stamping every point paints.
import { describe, expect, it } from "vitest";
import {
    circleMask,
    type RasterRegion,
    type Rgba,
    rasterCounts,
    rasterMask,
    rasterSquares,
} from "../../src/canvas/raster-points.ts";
import { rasterScatterLayers } from "../../src/canvas/raster-scatter-layers.ts";
import { densityGrid } from "../../src/density/density-grid.ts";

function region(width: number, height: number): RasterRegion {
    return {
        x: 3,
        y: 2,
        width,
        height,
        pixels: new Uint8ClampedArray(width * height * 4),
    };
}

/** Seeded points over (and a little past) a region of `width` × `height` CSS pixels. */
function cloud(points: number, width: number, height: number, seed = 7) {
    let state = seed;
    const next = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
    const out = new Float32Array(points * 2);
    for (let i = 0; i < points; i++) {
        out[i * 2] = next() * (width + 6);
        out[i * 2 + 1] = next() * (height + 6);
    }
    // a gap
    out[10] = Number.NaN;
    return out;
}

/** The largest channel difference between two pictures. */
function difference(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
    let worst = 0;
    for (let i = 0; i < a.length; i++) {
        worst = Math.max(worst, Math.abs((a[i] as number) - (b[i] as number)));
    }
    return worst;
}

const RED: Rgba = [255, 0, 0, 1];
const BLUE: Rgba = [0, 0, 255, 1];

describe("rasterCounts", () => {
    it("paints opaque squares of any size exactly as stamping each point does", () => {
        for (const [size, scale] of [
            [1, 1],
            [3, 1],
            [2, 1.5],
            [2, 2],
        ] as const) {
            const points = cloud(400, 30, 20);
            const stamped = region(45, 30);
            rasterSquares(stamped, points, 400, scale, scale, size, RED, 1);
            const counted = region(45, 30);
            const grid = densityGrid(
                counted,
                [{ points, length: 400 }],
                scale,
                scale,
                size,
            );
            rasterCounts(counted, grid, undefined, RED, 1);
            expect(difference(stamped.pixels, counted.pixels)).toBe(0);
        }
    });

    it("leaves a translucent series the alpha of its stamps over each other, within the stamps' own rounding", () => {
        // few enough stamps per pixel that stamping one by one (8 bits a stamp) does not stall
        const points = cloud(300, 30, 20);
        const stamped = region(30, 20);
        rasterSquares(stamped, points, 300, 1, 1, 2, RED, 0.4);
        const counted = region(30, 20);
        const grid = densityGrid(counted, [{ points, length: 300 }], 1, 1, 2);
        rasterCounts(counted, grid, undefined, RED, 0.4);
        expect(difference(stamped.pixels, counted.pixels)).toBeLessThanOrEqual(
            3,
        );
        // and exactly 1 − (1 − a)^n where it is known: one stamp, then n of them
        const single = region(8, 8);
        const one = new Float32Array([4, 4]);
        rasterCounts(
            single,
            densityGrid(single, [{ points: one, length: 1 }], 1, 1, 1),
            undefined,
            RED,
            0.4,
        );
        const stampedPixel = single.pixels.findIndex((value) => value > 0);
        expect(single.pixels[stampedPixel + 3]).toBe(Math.round(0.4 * 255));
        const five = region(8, 8);
        const same = new Float32Array([4, 4, 4, 4, 4, 4, 4, 4, 4, 4]);
        rasterCounts(
            five,
            densityGrid(five, [{ points: same, length: 5 }], 1, 1, 1),
            undefined,
            RED,
            0.4,
        );
        expect(five.pixels[stampedPixel + 3]).toBe(
            Math.round((1 - 0.6 ** 5) * 255),
        );
    });

    it("stamps round points from the circle's coverage, each pixel blended once", () => {
        const points = cloud(60, 30, 20);
        const stamped = region(60, 40);
        const mask = circleMask(5 * 2);
        rasterMask(stamped, points, 60, 2, 2, mask, BLUE, 1);
        const counted = region(60, 40);
        const grid = densityGrid(counted, [{ points, length: 60 }], 2, 2, 5);
        rasterCounts(counted, grid, mask, BLUE, 1);
        // the same pixels inked, the same solid ones; edges that overlap differ by their rounding
        for (let at = 0; at < stamped.pixels.length; at += 4) {
            expect((counted.pixels[at + 3] as number) > 0).toBe(
                (stamped.pixels[at + 3] as number) > 0,
            );
        }
        expect(difference(stamped.pixels, counted.pixels)).toBeLessThanOrEqual(
            3,
        );
    });

    it("weighs a sample's counts as the points they stand for", () => {
        const one = new Float32Array([4, 4]);
        const sampled = region(8, 8);
        rasterCounts(
            sampled,
            densityGrid(sampled, [{ points: one, length: 1 }], 1, 1, 1),
            undefined,
            RED,
            0.25,
            4,
        );
        const at = sampled.pixels.findIndex((value) => value > 0);
        expect(sampled.pixels[at + 3]).toBe(Math.round((1 - 0.75 ** 4) * 255));
    });
});

describe("rasterScatterLayers, any look that outnumbers the pixels", () => {
    const layers = (shape: "square" | "circle", opacity: number) => {
        const a = cloud(1500, 30, 20, 3);
        const b = cloud(1500, 30, 20, 11);
        return [
            { points: a, length: 1500, color: RED, opacity, size: 2, shape },
            {
                points: b,
                length: 1500,
                color: BLUE,
                opacity,
                size: 3,
                shape,
            },
        ] as const;
    };

    it("counts round and translucent series per pixel, in order, and paints what point by point paints", () => {
        for (const [shape, opacity] of [
            ["square", 1],
            ["circle", 1],
        ] as const) {
            const counted = region(30, 20);
            const drawn = rasterScatterLayers(
                counted,
                layers(shape, opacity),
                1,
                1,
                true,
            );
            expect(drawn.densityCells).toBeGreaterThan(0);
            const stamped = region(30, 20);
            const off = rasterScatterLayers(
                stamped,
                layers(shape, opacity),
                1,
                1,
                false,
            );
            expect(off.densityCells).toBe(0);
            expect(
                difference(stamped.pixels, counted.pixels),
            ).toBeLessThanOrEqual(shape === "circle" ? 3 : 0);
        }
    });

    it("blends a translucent crowd to the exact alpha, where stamping 8 bits at a time stalls short of it", () => {
        const counted = region(30, 20);
        rasterScatterLayers(counted, layers("square", 0.1), 1, 1, true);
        const stamped = region(30, 20);
        rasterScatterLayers(stamped, layers("square", 0.1), 1, 1, false);
        let countedAlpha = 0;
        let stampedAlpha = 0;
        for (let at = 3; at < counted.pixels.length; at += 4) {
            countedAlpha += counted.pixels[at] as number;
            stampedAlpha += stamped.pixels[at] as number;
        }
        // the same cloud, the counted one no lighter
        expect(countedAlpha).toBeGreaterThanOrEqual(stampedAlpha);
        expect(difference(stamped.pixels, counted.pixels)).toBeLessThan(40);
    });
});
