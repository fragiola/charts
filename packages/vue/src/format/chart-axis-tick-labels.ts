// The one text the adapter renders by itself (AGENTS.md rule 4): a tick's number or date,
// formatted by `Intl` with the app's locale and the chart's time zone. It lives in the `/format`
// entry because the main entry never imports the formats (rule 8).
import {
    type AxisTickOptions,
    formatAxisTicks,
    type NumberNotation,
} from "@fragiola/charts/format";
import { computed, defineComponent, h } from "vue";
import {
    ChartAxisTicks,
    type ChartTickFormatter,
} from "../components/chart-axis-ticks.ts";

export interface ChartAxisTickLabelsProps {
    /** a BCP 47 tag or a list of them (default: the runtime's locale) */
    locale?: string | readonly string[] | undefined;
    /** the zone a time axis' dates are written in (default: the axis' own, the chart's) */
    timeZone?: string | undefined;
    /** how a linear or a log axis' numbers are written (default `"standard"`) */
    notation?: NumberNotation | undefined;
}

/**
 * `ChartAxisTickLabels`: `Chart.AxisTicks` with every tick's value formatted by `Intl`, inside
 * `Chart.Axis`. Numbers at the precision of their step, dates as lines (the fine part per tick,
 * the coarse part where it changes), a band axis' categories as the document names them.
 *
 * ```vue
 * <Chart.Axis axis-id="time">
 *     <Chart.AxisLine />
 *     <ChartAxisTickLabels locale="pt-BR" />
 * </Chart.Axis>
 * ```
 *
 * For the app's own tick markup, call `formatAxisTicks` (same entry) and use `Chart.AxisTicks`
 * with a slot.
 */
export const ChartAxisTickLabels = defineComponent(
    (props: ChartAxisTickLabelsProps) => {
        const format = computed((): ChartTickFormatter => {
            const { locale, timeZone, notation } = props;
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
        return () => h(ChartAxisTicks, { format: format.value });
    },
    {
        name: "ChartAxisTickLabels",
        props: ["locale", "timeZone", "notation"],
    },
);
