import { computed, Directive, input } from "@angular/core";
import type { AxisView, ChartTypes, Tick } from "@fragiola/charts";
import { injectAxis } from "../inject/axis-tokens.ts";
import type { ChartAxisState } from "../inject/inject-chart-axis.ts";
import { chartValue, injectChartInternal } from "../inject/internal.ts";
import { bindKeyedViews } from "../utils/keyed-views.ts";

/** What a tick formatter is given beside the axis. */
export interface ChartTickFormatOptions {
    /** a band axis' categories, from its descriptor: a band tick's label is its category */
    readonly categories?: readonly string[];
}

/**
 * Formats an axis' ticks: one entry per tick of `axis.ticks`, in order, each with its label as
 * lines.
 */
export type ChartTickFormatter<T extends ChartTypes = ChartTypes> = (
    axis: AxisView<T>,
    options: ChartTickFormatOptions,
) => readonly { readonly lines: readonly string[] }[];

/** What the app's element for a tick is given: `let tick; let axis = axis; let lines = lines`. */
export interface ChartAxisTicksContext<T extends ChartTypes = ChartTypes> {
    readonly $implicit: Tick;
    readonly tick: Tick;
    readonly axis: ChartAxisState<T>;
    /** the tick's label as lines, written by `format`; undefined without one */
    readonly lines: readonly string[] | undefined;
}

/**
 * `*chartAxisTicks`: an axis' ticks, inside `[chartAxis]` (beside `[chartAxisLine]`): the app's
 * element once per tick (`<svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">`). With a
 * `format` (`*chartAxisTicks="let tick; let lines = lines; format: format"`), each tick's label
 * is in `lines`. It renders no element of its own.
 */
@Directive({ selector: "[chartAxisTicks]" })
export class ChartAxisTicks<T extends ChartTypes = ChartTypes> {
    /**
     * the ticks' labels: a formatter of the axis' values. The main entry formats nothing itself:
     * an app passes its own (`[chartRoot]`'s `format` gives the default axis one)
     */
    readonly format = input<ChartTickFormatter<T> | undefined>(undefined, {
        alias: "chartAxisTicksFormat",
    });

    constructor() {
        const internal = injectChartInternal();
        const state = injectAxis("chartAxisTicks");
        const categories = chartValue(
            internal,
            ["model"],
            (chart) =>
                chart.model.get("axis-by", { id: state().axisId })?.categories,
        );
        const labels = computed(() => {
            const format = this.format() as ChartTickFormatter | undefined;
            const axis = state().axis;
            if (!format) return undefined;
            if (!axis) return [];
            const named = categories();
            return format(axis, named ? { categories: named } : {});
        });
        const ticks = computed(() => {
            const axis = state();
            const lines = labels();
            return axis.ticks.map((tick, index) => ({
                $implicit: tick,
                tick,
                axis,
                lines: lines ? (lines[index]?.lines ?? NO_LINES) : undefined,
            }));
        });
        bindKeyedViews(
            ticks,
            (entry) => entry.tick.value,
            (entry): ChartAxisTicksContext => entry,
        );
    }

    static ngTemplateContextGuard<T extends ChartTypes>(
        _directive: ChartAxisTicks<T>,
        _context: unknown,
    ): _context is ChartAxisTicksContext<T> {
        return true;
    }
}

const NO_LINES: readonly string[] = Object.freeze([]);
