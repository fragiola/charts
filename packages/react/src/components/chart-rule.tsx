import {
    type BarOrientation,
    type ChartRuleDatum,
    type ChartTypes,
    type PointFields,
    pointFields,
    rulePath,
} from "@fragiola/charts";
import type * as React from "react";
import {
    useChartContext,
    useEngineValue,
    useModelValue,
    useSeriesOf,
} from "../hooks/internal.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** A rule's state. */
export interface ChartRuleState<T extends ChartTypes = ChartTypes> {
    readonly rule: ChartRuleDatum<T>;
    readonly seriesId: T["seriesId"];
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    /** which way it stands: `"vertical"`, or `"horizontal"` on a band y axis (`data-orientation`) */
    readonly orientation: BarOrientation;
    /** its point's other values, when its series has fields (`{ base }`) */
    readonly fields: PointFields | undefined;
    readonly selected: boolean;
    /** the pointer is over this rule's point */
    readonly hovered: boolean;
}

export type ChartRuleProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
    ChartRuleState<T>,
    SVGPathElement,
    "d"
> & {
    rule: ChartRuleDatum<T>;
    /** a cap across each end (an error bar's whiskers), its length in pixels; default none */
    cap?: number;
};

/**
 * `Chart.Rule`: one rule's `path`, from its base end to its value end, placed by the engine, with
 * a cap across each end when given one. A stroke, no fill: styled by the app (`stroke`, a
 * `stroke-width`), the heads are `Chart.Points` at either `end`.
 */
export function ChartRule<T extends ChartTypes = ChartTypes>(
    props: ChartRuleProps<T>,
): React.ReactElement {
    const { rule, cap = 0, ...rest } = props;
    const series = useSeriesOf(rule.seriesId);
    const selected = useModelValue((state) =>
        state.selection.some(
            (point) =>
                point.seriesId === rule.seriesId && point.index === rule.index,
        ),
    );
    const hovered = useEngineValue(["hover"], (engine) => {
        const target = engine.get("hover")?.target;
        return (
            target?.seriesId === rule.seriesId && target.index === rule.index
        );
    });
    const { data } = useChartContext();
    const orientation = series?.orientation ?? "vertical";
    const state: ChartRuleState = {
        rule,
        seriesId: rule.seriesId,
        seriesIndex: series?.index ?? 0,
        orientation,
        fields: pointFields(data.get(rule.seriesId), rule.index),
        selected,
        hovered,
    };
    return useRenderElement("path", rest, {
        state: state as ChartRuleState<T>,
        props: {
            ...dataAttributes({
                "charts-part": "rule",
                "series-id": rule.seriesId,
                "series-index": series?.index,
                index: rule.index,
                orientation,
                selected,
                hovered,
            }),
            fill: "none",
            d: rulePath(rule, cap, orientation),
        },
    });
}
