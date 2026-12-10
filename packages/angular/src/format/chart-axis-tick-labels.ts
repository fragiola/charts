// The one text the adapter renders by itself (AGENTS.md rule 4): a tick's number or date,
// formatted by `Intl` with the app's locale and the chart's time zone. It lives in the `/format`
// entry because the main entry never imports the formats (rule 8).
import { Component, computed, input } from "@angular/core";
import {
    type AxisTickOptions,
    formatAxisTicks,
    type NumberNotation,
} from "@fragiola/charts/format";
import {
    ɵbindAttributes as bindAttributes,
    ChartAxisTick,
    ChartAxisTickLabel,
    ChartAxisTickMark,
    ChartAxisTicks,
    type ChartTickFormatter,
    ɵinjectHost as injectHost,
} from "@fragiola/charts-angular";

/**
 * `[chartAxisTickLabels]`: the ticks of the enclosing `[chartAxis]`, each with its mark and its
 * value formatted by `Intl` (`*chartAxisTicks` with the `Intl` formatter in place), inside the
 * app's `g` (`data-charts-part="axis-tick-labels"`). Numbers at the precision of their step, dates
 * as lines (the fine part per tick, the coarse part where it changes), a band axis' categories as
 * the document names them.
 *
 * ```html
 * <svg:g chartAxis axisId="time">
 *     <svg:line chartAxisLine />
 *     <svg:g chartAxisTickLabels locale="pt-BR" />
 * </svg:g>
 * ```
 *
 * For the app's own tick markup, give `formatAxisTicks` (same entry) to `*chartAxisTicks`
 * (`format: formatter`).
 */
@Component({
    selector: "[chartAxisTickLabels]",
    exportAs: "chartAxisTickLabels",
    imports: [
        ChartAxisTicks,
        ChartAxisTick,
        ChartAxisTickMark,
        ChartAxisTickLabel,
    ],
    template: `<svg:g *chartAxisTicks="let tick; let lines = lines; format: format()" [chartAxisTick]="tick"><svg:line chartAxisTickMark /><svg:text chartAxisTickLabel [lines]="lines" /></svg:g>`,
})
export class ChartAxisTickLabels {
    /** a BCP 47 tag or a list of them (default: the runtime's locale) */
    readonly locale = input<string | readonly string[] | undefined>();
    /** the zone a time axis' dates are written in (default: the axis' own, the chart's) */
    readonly timeZone = input<string | undefined>();
    /** how a linear or a log axis' numbers are written (default `"standard"`) */
    readonly notation = input<NumberNotation | undefined>();
    /** @internal */
    protected readonly format = computed((): ChartTickFormatter => {
        const locale = this.locale();
        const timeZone = this.timeZone();
        const notation = this.notation();
        return (axis, given) => {
            const options: AxisTickOptions = {
                ...given,
                ...(locale !== undefined ? { locale } : {}),
                ...(timeZone !== undefined ? { timeZone } : {}),
                ...(notation !== undefined ? { notation } : {}),
            };
            return formatAxisTicks(axis, options);
        };
    });

    constructor() {
        bindAttributes(injectHost(), () => ({
            "data-charts-part": "axis-tick-labels",
        }));
    }
}
