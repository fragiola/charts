import { Component, computed, input, type Signal } from "@angular/core";
import type { ChartTypes, PointValueField } from "@fragiola/charts";
import {
    type ChartTooltipValueState,
    injectTooltip,
    injectTooltipItem,
} from "../inject/tooltip-tokens.ts";
import { bindAttributes, dataAttributes } from "../utils/bind-attributes.ts";
import { bindPresence } from "../utils/bind-presence.ts";
import { injectHost } from "../utils/host.ts";

/**
 * `[chartTooltipValue]`: one value of the point (the app's `span`,
 * `data-charts-part="tooltip-value"`, `data-field` when it is a field), inside
 * `[chartTooltipItem]`. With no content of the app's it writes the value with the root's `format`
 * (`Intl`, the app's locale), and nothing without one. A `field` the point does not have takes the
 * element out of the document (a comment keeps its place) until it has one.
 */
@Component({
    selector: "[chartTooltipValue]",
    exportAs: "chartTooltipValue",
    template: `<ng-content>{{ text() }}</ng-content>`,
})
export class ChartTooltipValue<T extends ChartTypes = ChartTypes> {
    /**
     * which value: the point's own (default), or a field its series shows beside it (a range's
     * `"base"`, a bubble's `"size"`, a ranked series' `"value"`)
     */
    readonly field = input<PointValueField | undefined>();
    /** the value's state, null while the point has no such field */
    readonly state: Signal<ChartTooltipValueState<T> | null>;
    /** @internal */
    protected readonly text: Signal<string>;

    constructor() {
        const element = injectHost<HTMLElement>();
        const tooltip = injectTooltip("chartTooltipValue");
        const item = injectTooltipItem("chartTooltipValue");
        this.state = computed((): ChartTooltipValueState | null => {
            const field = this.field();
            const state = item();
            const shown =
                field === undefined
                    ? {
                          axisId: state.values.valueAxisId,
                          value: state.values.value,
                      }
                    : state.values.fields.find(
                          (entry) => entry.field === field,
                      );
            return shown
                ? { ...state, field, value: shown.value, axisId: shown.axisId }
                : null;
        }) as unknown as Signal<ChartTooltipValueState<T> | null>;
        this.text = computed(() => {
            const state = this.state() as ChartTooltipValueState | null;
            const write = tooltip.text();
            return state && write ? write(state.axisId, state.value) : "";
        });
        bindPresence(element, () => this.state() !== null);
        bindAttributes(element, () =>
            dataAttributes({
                "charts-part": "tooltip-value",
                field: this.state()?.field,
            }),
        );
    }
}
