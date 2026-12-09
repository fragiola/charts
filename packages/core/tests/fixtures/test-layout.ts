// The smallest layout that exercises the `ChartLayout` contract and the render pipeline without a
// chart family: a bar (a rect) per point of every visible series and a dot (a circle, the part
// `"dot"`) on its top, in the plot's pixels, with a baseline guide per series and a frame guide.
// Each series takes a row of the plot; a bar's height is its value over the row's largest.
import type { ChartLayout } from "../../src/marks/chart-layout.ts";
import { marksToBuffers } from "../../src/marks/create-mark-buffers-builder.ts";
import type { Guide, Mark } from "../../src/marks/mark.ts";

export const TEST_DOT_RADIUS = 3;

export function createTestLayout(): ChartLayout {
    return {
        family: "test",
        buffers: ({ state, data, plot }) => {
            const marks: Mark[] = [];
            const guides: Guide[] = [
                {
                    kind: "frame",
                    index: 0,
                    shape: { type: "rect", ...plot },
                    x: plot.x,
                    y: plot.y,
                    value: 0,
                },
            ];
            const visible = state.series.filter((series) => !series.hidden);
            const row = plot.height / Math.max(1, visible.length);
            visible.forEach((series, at) => {
                const stored = data.get(series.id);
                if (!stored) return;
                const bottom = plot.y + (at + 1) * row;
                const column = plot.width / Math.max(1, stored.length);
                const largest = Math.max(1, ...stored.y);
                for (let index = 0; index < stored.length; index++) {
                    const value = stored.y[index] as number;
                    const height = (value / largest) * row * 0.8;
                    const x = plot.x + index * column + column * 0.1;
                    const middle = x + column * 0.4;
                    const top = bottom - height;
                    const point = { seriesId: series.id, index, value };
                    marks.push({
                        ...point,
                        shape: {
                            type: "rect",
                            x,
                            y: top,
                            width: column * 0.8,
                            height,
                        },
                        x: middle,
                        y: top + height / 2,
                    });
                    marks.push({
                        ...point,
                        shape: {
                            type: "circle",
                            cx: middle,
                            cy: top,
                            r: TEST_DOT_RADIUS,
                        },
                        x: middle,
                        y: top,
                        part: "dot",
                    });
                }
                guides.push({
                    kind: "baseline",
                    index: at,
                    shape: {
                        type: "polyline",
                        points: Float64Array.of(
                            plot.x,
                            bottom,
                            plot.x + plot.width,
                            bottom,
                        ),
                        width: 1,
                    },
                    x: plot.x,
                    y: bottom,
                    value: 0,
                    seriesId: series.id,
                });
            });
            return {
                buffers: marksToBuffers(marks),
                guides,
                frame: { ...plot, cx: 0, cy: 0, radius: 0, innerRadius: 0 },
            };
        },
    };
}
