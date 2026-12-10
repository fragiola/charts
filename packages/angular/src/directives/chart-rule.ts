import { computed, Directive, input, type Signal } from "@angular/core";
import {
    type BarOrientation,
    type ChartRuleDatum,
    type ChartTypes,
    type PointFields,
    pointFields,
    rulePath,
} from "@fragiola/charts";
import {
    engineValue,
    injectChartInternal,
    modelValue,
    samePoint,
    seriesOf,
} from "../inject/internal.ts";
import {
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost, optionalNumber } from "../utils/host.ts";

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

/**
 * `[chartRule]="rule"`: one rule's `path` (the app's), from its base end to its value end, placed
 * by the engine, with a cap across each end when given one (`cap`, pixels). A stroke, no fill:
 * `fill="none"` is a presentation attribute any CSS rule overrides; the heads are `*chartPoints`
 * at either `end`.
 */
@Directive({ selector: "[chartRule]", exportAs: "chartRule" })
export class ChartRule<T extends ChartTypes = ChartTypes> {
    /** the rule (`[chartRule]="rule"`, from `*chartRules`) */
    readonly rule = input.required<ChartRuleDatum<T>>({ alias: "chartRule" });
    /** a cap across each end (an error bar's whiskers), its length in pixels; default none */
    readonly cap = input<number | undefined, unknown>(undefined, {
        transform: optionalNumber,
    });
    /** the rule's state */
    readonly state: Signal<ChartRuleState<T>>;

    constructor() {
        const element = injectHost<SVGPathElement>();
        const internal = injectChartInternal();
        const series = seriesOf(internal, () => this.rule().seriesId);
        const selected = modelValue(internal, (state) =>
            state.selection.some((point) => samePoint(point, this.rule())),
        );
        const hovered = engineValue(internal, ["hover"], (engine) =>
            samePoint(engine.get("hover")?.target, this.rule()),
        );
        this.state = computed(() => {
            const rule = this.rule();
            return {
                rule,
                seriesId: rule.seriesId,
                seriesIndex: series()?.index ?? 0,
                orientation: series()?.orientation ?? "vertical",
                fields: pointFields(
                    internal.current().data.get(rule.seriesId),
                    rule.index,
                ),
                selected: selected(),
                hovered: hovered(),
            };
        }) as unknown as Signal<ChartRuleState<T>>;
        bindAttributes(element, () => {
            const state = this.state();
            const { rule } = state;
            return {
                ...dataAttributes({
                    "charts-part": "rule",
                    "series-id": rule.seriesId,
                    "series-index": series()?.index,
                    index: rule.index,
                    orientation: state.orientation,
                    selected: state.selected,
                    hovered: state.hovered,
                }),
                d: rulePath(rule, this.cap() ?? 0, state.orientation),
            };
        });
        bindBaseAttributes(element, () => ({ fill: "none" }));
    }
}
