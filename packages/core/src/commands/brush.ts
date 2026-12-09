import type { AxisRange } from "../model/chart-types.ts";
import { brushSchema } from "../schema/chart-schema.ts";
import { applied, defineCommand, fail, nextState } from "./define-command.ts";

export const brushSet = defineCommand({
    name: "brush.set",
    description:
        'Brush a region of the plot: one range ([start, end] in the axis\' units, in either order) on an x axis for a band across the plot, or a range on an x axis and one on a y axis for a rectangle. A chart with several axes of one dimension may give a range for each. One range per axis. Replaces the previous brush; the brush only marks the region (`viewport.fit` with `to: "brush"` zooms to it).',
    payloadSchema: brushSchema,
    resultSchema: brushSchema,
    reduce: (state, payload) => {
        const seen = new Set<string>();
        const ranges: AxisRange[] = [];
        for (let i = 0; i < payload.ranges.length; i++) {
            const { axisId, range } = payload.ranges[i] as AxisRange;
            if (!state.axes.some((axis) => axis.id === axisId)) {
                return fail(
                    "not_found",
                    `No axis "${axisId}"`,
                    `/ranges/${i}/axisId`,
                );
            }
            if (seen.has(axisId)) {
                return fail(
                    "refused",
                    `Axis "${axisId}" has a range already`,
                    `/ranges/${i}/axisId`,
                );
            }
            seen.add(axisId);
            const [a, b] = range;
            ranges.push(
                Object.freeze({
                    axisId,
                    range: Object.freeze([
                        Math.min(a, b),
                        Math.max(a, b),
                    ] as const),
                }),
            );
        }
        const brush = Object.freeze({ ranges: Object.freeze(ranges) });
        return applied(brush, nextState(state, { brush }));
    },
});

export const brushClear = defineCommand({
    name: "brush.clear",
    description: "Remove the brush.",
    payloadSchema: { type: "object", additionalProperties: false },
    resultSchema: { type: "null" },
    reduce: (state) =>
        applied(null, state.brush ? nextState(state, { brush: null }) : state),
});
