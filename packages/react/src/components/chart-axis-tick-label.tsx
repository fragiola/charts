import type { ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import {
    type ChartAxisTickState,
    useAxisTickContext,
} from "./chart-axis-tick.tsx";
import { outward } from "./chart-axis-tick-mark.tsx";

export type ChartAxisTickLabelProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<ChartAxisTickState<T>, SVGTextElement, "x" | "y"> & {
        /** its distance from the axis' edge, away from the plot, in pixels (default 8) */
        offset?: number;
        /**
         * the label as lines, one under the other: a tick's formatted value
         * (`formatAxisTicks` of `@fragiola/charts-react/format` gives them). Or pass `children`
         */
        lines?: readonly string[];
        /** the app's own label, instead of `lines` */
        children?: React.ReactNode;
    };

/** the distance between two lines of a label, in the label's own font size */
const LINE = 1.2;

/**
 * `Chart.AxisTickLabel`: a tick's `text`, placed beside the axis' edge away from the plot and
 * anchored on the tick: centred under a bottom axis and over a top one, ending at a start axis
 * and starting at an end one (mirrored in rtl). Inside `Chart.AxisTick`. Its position is the
 * `x` and `y` the `offset` gives; `text-anchor` and `dominant-baseline` are presentation
 * attributes, which any CSS overrides. It renders the `lines` or the children it is given and
 * no text of its own.
 */
export function ChartAxisTickLabel<T extends ChartTypes = ChartTypes>(
    props: ChartAxisTickLabelProps<T>,
): React.ReactElement {
    const {
        offset = 8,
        lines,
        children,
        ...rest
    } = props as unknown as ChartAxisTickLabelProps;
    const state = useAxisTickContext("AxisTickLabel");
    const { axis } = state;
    const [x, y] = outward(axis.edge, axis.direction);
    const count = lines?.length ?? 1;
    // where the first line starts so the lines stay beside the edge: under a bottom axis they
    // run down from it, over a top one up to it, beside a start or an end one around its middle
    const first =
        axis.edge === "top"
            ? -(count - 1) * LINE
            : axis.edge === "bottom"
              ? 0
              : (-(count - 1) * LINE) / 2;
    const content =
        children ??
        (lines && lines.length > 1
            ? lines.map((line, index) => (
                  <tspan
                      // biome-ignore lint/suspicious/noArrayIndexKey: a label's lines have no identity but their order
                      key={index}
                      data-charts-part="axis-tick-label-line"
                      x={x * offset}
                      dy={`${index === 0 ? first : LINE}em`}
                  >
                      {line}
                  </tspan>
              ))
            : lines?.[0]);
    return useRenderElement("text", rest, {
        state,
        props: {
            ...dataAttributes({
                "charts-part": "axis-tick-label",
                "axis-id": axis.axisId,
                dimension: axis.dimension,
            }),
            x: x * offset,
            y: y * offset,
            // towards the plot's side of the text: a start axis' labels end at the axis in
            // either direction (`end` is the far side from where the text starts)
            textAnchor:
                axis.dimension === "x"
                    ? "middle"
                    : axis.edge === "start"
                      ? "end"
                      : "start",
            dominantBaseline:
                axis.edge === "bottom"
                    ? "hanging"
                    : axis.edge === "top"
                      ? "auto"
                      : "middle",
            children: content,
        },
    });
}
