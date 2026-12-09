// Bars traced from their buffers (Issue #13): edges on device pixels at any ratio, shared edges
// shared, one path however many bars.
import { describe, expect, it } from "vitest";
import { traceBars } from "../../src/canvas/trace-bars.ts";
import { affineTransform } from "../../src/coord/view-transform.ts";
import { createMarkBuffersBuilder } from "../../src/marks/create-mark-buffers-builder.ts";

function rects(list: readonly (readonly [number, number, number, number])[]) {
    const builder = createMarkBuffersBuilder();
    list.forEach(([x, y, width, height], index) => {
        builder.mark("s", index, x, y, height).rect(x, y, width, height);
    });
    return builder.finish();
}

function recorder() {
    const calls: number[][] = [];
    const rounded: number[][] = [];
    return {
        calls,
        rounded,
        context: {
            rect: (...args: number[]) => calls.push(args),
            roundRect: (...args: number[]) => rounded.push(args),
        },
    };
}

const IDENTITY = affineTransform(1, 0, 1, 0);

describe("traceBars", () => {
    it("snaps every edge to a device pixel, at whole and fractional ratios", () => {
        for (const scale of [1, 1.25, 1.5, 2, 2.625]) {
            const { calls, context } = recorder();
            traceBars(
                context,
                rects([
                    [10.3, 20.7, 15.2, 60.1],
                    [40.49, 5.5, 7.77, 30.3],
                ]),
                IDENTITY,
                { scaleX: scale, scaleY: scale },
            );
            expect(calls).toHaveLength(2);
            for (const [x, y, width, height] of calls as [
                number,
                number,
                number,
                number,
            ][]) {
                for (const edge of [x, x + width, y, y + height]) {
                    expect(edge * scale).toBeCloseTo(
                        Math.round(edge * scale),
                        9,
                    );
                }
            }
            // each edge within half a device pixel of where the bar is
            const [x, y, width, height] = calls[0] as number[];
            expect(Math.abs((x as number) - 10.3) * scale).toBeLessThanOrEqual(
                0.5,
            );
            expect(
                Math.abs((x as number) + (width as number) - 25.5) * scale,
            ).toBeLessThanOrEqual(0.5 + 1e-9);
            expect(Math.abs((y as number) - 20.7) * scale).toBeLessThanOrEqual(
                0.5,
            );
            expect(
                Math.abs((y as number) + (height as number) - 80.8) * scale,
            ).toBeLessThanOrEqual(0.5 + 1e-9);
        }
    });

    it("keeps a shared edge shared: a pile has no seam and no overlap", () => {
        const { calls, context } = recorder();
        // two layers of a pile, the second from where the first ends, drawn bottom up
        traceBars(
            context,
            rects([
                [10.2, 50.4, 20.6, 30.3],
                [10.2, 20.15, 20.6, 30.25],
            ]),
            IDENTITY,
            { scaleX: 1.5, scaleY: 1.5 },
        );
        const [lower, upper] = calls as [number[], number[]];
        expect((upper[1] as number) + (upper[3] as number)).toBeCloseTo(
            lower[1] as number,
            9,
        );
        expect(upper[0]).toBe(lower[0]);
        expect(upper[2]).toBe(lower[2]);
    });

    it("draws a bar that has any extent on at least one device pixel, and no bar for a missing or zero value", () => {
        const { calls, context } = recorder();
        traceBars(
            context,
            rects([
                [10.1, 10, 0.2, 40],
                [30, 20.2, 10, 0.1],
                [50, 20, 10, 0],
                [70, 20, 10, Number.NaN],
            ]),
            IDENTITY,
            { scaleX: 1, scaleY: 1 },
        );
        expect(calls).toEqual([
            [10, 10, 1, 40],
            [30, 20, 10, 1],
        ]);
    });

    it("follows the view's transform, a flipped axis included, and leaves out bars outside the clip", () => {
        const { calls, context } = recorder();
        // band places 0–3 at 100 px a band, values up the screen from y = 300
        const transform = affineTransform(100, 20, -2, 300);
        const traced = traceBars(
            context,
            rects([
                [0.1, 0, 0.8, 50],
                [1.1, 0, 0.8, -25],
                [9.1, 0, 0.8, 50],
            ]),
            transform,
            {
                scaleX: 1,
                scaleY: 1,
                clip: { x: 20, y: 0, width: 400, height: 400 },
            },
        );
        expect(traced).toBe(2);
        expect(calls).toEqual([
            [30, 200, 80, 100],
            [130, 300, 80, 50],
        ]);
    });

    it("at volume, traces the bars that share a pixel column as one rectangle: bounded by the pixels", () => {
        const bars: [number, number, number, number][] = [];
        // 20 000 bars over 200 px: a hundred a pixel, every one from the baseline
        for (let i = 0; i < 20_000; i++) {
            bars.push([i / 100, 0, 0.008, 10 + ((i * 37) % 90)]);
        }
        const { calls, context } = recorder();
        const traced = traceBars(context, rects(bars), IDENTITY, {
            scaleX: 1,
            scaleY: 1,
        });
        expect(traced).toBe(200);
        expect(calls).toHaveLength(200);
        // each column's rectangle reaches its tallest bar
        expect(calls[0]).toEqual([0, 0, 1, 99]);
    });

    it("rounds the corners of a bar large enough for the radius, and leaves a thin one square", () => {
        const { calls, rounded, context } = recorder();
        traceBars(
            context,
            rects([
                [10, 10, 20, 40],
                [50, 10, 0.4, 40],
            ]),
            IDENTITY,
            { scaleX: 1, scaleY: 1, radius: 3 },
        );
        expect(rounded).toEqual([[10, 10, 20, 40, 3]]);
        expect(calls).toHaveLength(1);
    });

    it("keeps a bar whose far edge is billions of pixels away (a deep zoom on its value axis)", () => {
        const { calls, context } = recorder();
        // zoomed until the bar's base is 4e9 device pixels below the plot it still crosses
        traceBars(
            context,
            rects([[10, 0, 20, 100]]),
            affineTransform(1, 0, 2e7, 0),
            {
                scaleX: 2,
                scaleY: 2,
                clip: { x: 0, y: 0, width: 100, height: 100 },
            },
        );
        expect(calls).toEqual([[10, 0, 20, 2e9]]);
    });

    it("traces nothing for a bar with no place (a missing edge)", () => {
        const { calls, context } = recorder();
        traceBars(context, rects([[Number.NaN, 0, 20, 100]]), IDENTITY, {
            scaleX: 1,
            scaleY: 1,
            clip: { x: 0, y: 0, width: 100, height: 100 },
        });
        expect(calls).toEqual([]);
    });
});
