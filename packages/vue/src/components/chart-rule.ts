import {
    type BarOrientation,
    type ChartRuleDatum,
    type ChartTypes,
    type PointFields,
    pointFields,
    rulePath,
} from "@fragiola/charts";
import {
    useChartInternal,
    useEngineValue,
    useModelValue,
    useSeriesOf,
} from "../composables/internal.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";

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

export interface ChartRuleProps extends PrimitiveProps {
    rule: ChartRuleDatum;
    /** a cap across each end (an error bar's whiskers), its length in pixels; default none */
    cap?: number | undefined;
}

export type ChartRuleSlots<T extends ChartTypes = ChartTypes> = RenderSlot<
    ChartRuleState<T>
>;

/**
 * `Chart.Rule`: one rule's `path`, from its base end to its value end, placed by the engine, with
 * a cap across each end when given one. A stroke, no fill: styled by the app (`stroke`, a
 * `stroke-width`), the heads are `Chart.Points` at either `end`.
 */
export const ChartRule: ChartComponent<ChartRuleProps, ChartRuleSlots> =
    definePrimitive<ChartRuleProps, ChartRuleSlots>(
        "Rule",
        ["rule", "cap", "as"],
        (props, { attrs, slots }) => {
            const internal = useChartInternal();
            const series = useSeriesOf(() => props.rule.seriesId);
            const selected = useModelValue((state) =>
                state.selection.some(
                    (point) =>
                        point.seriesId === props.rule.seriesId &&
                        point.index === props.rule.index,
                ),
            );
            const hovered = useEngineValue(["hover"], (engine) => {
                const target = engine.get("hover")?.target;
                return (
                    target?.seriesId === props.rule.seriesId &&
                    target.index === props.rule.index
                );
            });
            return () => {
                const { rule } = props;
                const orientation = series.value?.orientation ?? "vertical";
                const state: ChartRuleState = {
                    rule,
                    seriesId: rule.seriesId,
                    seriesIndex: series.value?.index ?? 0,
                    orientation,
                    fields: pointFields(
                        internal.current.value.data.get(rule.seriesId),
                        rule.index,
                    ),
                    selected: selected.value,
                    hovered: hovered.value,
                };
                return renderElement({
                    tag: "path",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state,
                    props: {
                        ...dataAttributes({
                            "charts-part": "rule",
                            "series-id": rule.seriesId,
                            "series-index": series.value?.index,
                            index: rule.index,
                            orientation,
                            selected: state.selected,
                            hovered: state.hovered,
                        }),
                        fill: "none",
                        d: rulePath(rule, props.cap ?? 0, orientation),
                    },
                });
            };
        },
    );
