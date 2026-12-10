import { Component, computed, input, type Signal } from "@angular/core";
import { tickLabelPlace } from "@fragiola/charts";
import {
    type ChartAxisTickState,
    injectAxisTick,
} from "../inject/axis-tokens.ts";
import {
    attributeValues,
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost, optionalNumber } from "../utils/host.ts";

/**
 * `[chartAxisTickLabel]`: a tick's `text` (the app's), placed beside the axis' edge away from the
 * plot and anchored on the tick: centred under a bottom axis and over a top one, ending at a start
 * axis and starting at an end one (mirrored in rtl). Inside `[chartAxisTick]`. Its position is the
 * `x` and `y` the `offset` gives; `text-anchor` and `dominant-baseline` are presentation
 * attributes, which any CSS overrides. It renders the `lines` it is given, or the app's own
 * content, and no text of its own.
 */
@Component({
    selector: "[chartAxisTickLabel]",
    exportAs: "chartAxisTickLabel",
    template: `<ng-content>@if (lines(); as given) {@if (given.length > 1) {@for (line of given; track $index) {<svg:tspan data-charts-part="axis-tick-label-line" [attr.x]="place().x" [attr.dy]="($index === 0 ? place().firstLine : place().lineHeight) + 'em'">{{ line }}</svg:tspan>}} @else {{{ given[0] }}}}</ng-content>`,
})
export class ChartAxisTickLabel {
    /** its distance from the axis' edge, away from the plot, in pixels (default 8) */
    readonly offset = input<number | undefined, unknown>(undefined, {
        transform: optionalNumber,
    });
    /** the label as lines, one under the other: a tick's formatted value. Or write the app's own content */
    readonly lines = input<readonly string[] | undefined>();
    /** the tick's state */
    readonly state: Signal<ChartAxisTickState>;
    /** @internal */
    protected readonly place;

    constructor() {
        const element = injectHost<SVGTextElement>();
        this.state = injectAxisTick("chartAxisTickLabel");
        this.place = computed(() => {
            const { axis } = this.state();
            return tickLabelPlace({
                dimension: axis.dimension,
                edge: axis.edge,
                direction: axis.direction,
                offset: this.offset() ?? 8,
                lines: this.lines()?.length ?? 1,
            });
        });
        bindAttributes(element, () => {
            const { axis } = this.state();
            const place = this.place();
            return {
                ...dataAttributes({
                    "charts-part": "axis-tick-label",
                    "axis-id": axis.axisId,
                    dimension: axis.dimension,
                }),
                ...attributeValues({ x: place.x, y: place.y }),
            };
        });
        bindBaseAttributes(element, () => ({
            "text-anchor": this.place().textAnchor,
            "dominant-baseline": this.place().dominantBaseline,
        }));
    }
}
