// One mark of every shape kind: what the buffers, the index and the painters are checked with
// shape by shape, whatever layout made the marks.
import type { Mark } from "../../src/marks/mark.ts";

/** One mark of every shape kind, some overlapping, in pixels. */
export function everyShapeMarks(): Mark[] {
    const at = (
        index: number,
        shape: Mark["shape"],
        x: number,
        y: number,
        extras: Partial<Mark> = {},
    ): Mark => ({ seriesId: "s", index, shape, x, y, value: index, ...extras });
    return [
        at(
            0,
            {
                type: "arc",
                cx: 120,
                cy: 120,
                innerRadius: 30,
                outerRadius: 80,
                startAngle: 0.3,
                endAngle: 2.2,
            },
            150,
            100,
        ),
        at(1, { type: "rect", x: 200, y: 40, width: 60, height: 90 }, 230, 85),
        at(2, { type: "circle", cx: 300, cy: 200, r: 6 }, 300, 200, {
            part: "dot",
        }),
        at(
            3,
            {
                type: "polygon",
                rings: [
                    Float64Array.of(320, 40, 420, 40, 420, 140, 320, 140),
                    Float64Array.of(350, 70, 390, 70, 390, 110, 350, 110),
                ],
            },
            370,
            55,
            { tone: 0.5 },
        ),
        at(
            4,
            {
                type: "polyline",
                points: Float64Array.of(40, 260, 120, 220, 200, 280, 260, 240),
                width: 3,
            },
            120,
            220,
        ),
        at(
            5,
            {
                type: "ribbon",
                x0: 280,
                y0: 260,
                x1: 440,
                y1: 320,
                thickness: 20,
            },
            360,
            290,
            { depth: 2 },
        ),
        at(
            6,
            {
                type: "candle",
                x: 460,
                width: 14,
                open: 120,
                high: 60,
                low: 200,
                close: 90,
                style: "candle",
            },
            467,
            90,
            { fields: { open: 1, high: 2, low: 0.5, close: 1.5 } },
        ),
        at(
            7,
            {
                type: "candle",
                x: 490,
                width: 14,
                open: 90,
                high: 50,
                low: 180,
                close: 140,
                style: "ohlc",
            },
            497,
            140,
            { fields: { open: 1.5, high: 2.5, low: 0.4, close: 1 } },
        ),
        at(
            8,
            {
                type: "box",
                x: 520,
                width: 30,
                min: 240,
                q1: 200,
                median: 170,
                q3: 140,
                max: 90,
            },
            535,
            170,
        ),
        at(9, { type: "circle", cx: 230, cy: 85, r: 4 }, 230, 85),
    ];
}
