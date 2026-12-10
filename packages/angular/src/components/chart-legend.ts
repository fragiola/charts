import {
    Component,
    computed,
    contentChild,
    Directive,
    inject,
    input,
    type Signal,
    TemplateRef,
} from "@angular/core";
import type { ChartTypes, SeriesDescriptor } from "@fragiola/charts";
import { ChartLegendItem } from "../directives/chart-legend-item.ts";
import { injectChartInternal, modelValue } from "../inject/internal.ts";
import {
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { ChartOutlet } from "../utils/chart-outlet.ts";
import { injectHost, optionalBoolean } from "../utils/host.ts";

/** The legend's state. */
export interface ChartLegendState<T extends ChartTypes = ChartTypes> {
    /** the series as the legend lists them */
    readonly series: readonly SeriesDescriptor<T>[];
}

/** What the app's template for a legend entry is given: `let-series`. */
export interface ChartLegendContext<T extends ChartTypes = ChartTypes> {
    readonly $implicit: SeriesDescriptor<T>;
    readonly series: SeriesDescriptor<T>;
}

/**
 * `[chartLegendTemplate]`: the app's template for each series of a `[chartLegend]`, shown or
 * hidden (put a `[chartLegendItem]` in it).
 */
@Directive({ selector: "[chartLegendTemplate]" })
export class ChartLegendTemplate<T extends ChartTypes = ChartTypes> {
    /** @internal */
    readonly template = inject<TemplateRef<ChartLegendContext<T>>>(TemplateRef);

    static ngTemplateContextGuard<T extends ChartTypes>(
        _template: ChartLegendTemplate<T>,
        _context: unknown,
    ): _context is ChartLegendContext<T> {
        return true;
    }
}

/**
 * `[chartLegend]`: a `div` (the app's; `role="group"` unless it gives its own, named by its
 * `aria-label`) with an entry per series of the document, in the document's order (`reversed`:
 * the other way). Without a `[chartLegendTemplate]` each series is a `[chartLegendItem]` button
 * holding a marker (`data-charts-part="legend-marker"`, hidden from assistive technology) and the
 * series' id, the app's own string: name the series in a template when its id is not its name.
 * Its items are tab stops in the order it lists them.
 */
@Component({
    selector: "[chartLegend]",
    exportAs: "chartLegend",
    imports: [ChartOutlet, ChartLegendItem],
    template: `@for (entry of state().series; track entry.id) {@if (item(); as given) {<ng-container [chartOutlet]="given.template" [chartOutletContext]="{ $implicit: entry, series: entry }" />} @else {<button [chartLegendItem]="entry.id"><span data-charts-part="legend-marker" aria-hidden="true"></span><span data-charts-part="legend-label">{{ entry.id }}</span></button>}}`,
})
export class ChartLegend<T extends ChartTypes = ChartTypes> {
    /** the last series first: a column legend then reads like a stack, whose last series is on top */
    readonly reversed = input<boolean | undefined, unknown>(undefined, {
        transform: optionalBoolean,
    });
    /** the legend's state */
    readonly state: Signal<ChartLegendState<T>>;
    /** @internal */
    protected readonly item = contentChild(ChartLegendTemplate);

    constructor() {
        const element = injectHost<HTMLElement>();
        const all = modelValue(injectChartInternal(), (state) => state.series);
        this.state = computed(() => ({
            series: this.reversed() ? [...all()].reverse() : all(),
        })) as unknown as Signal<ChartLegendState<T>>;
        bindAttributes(element, () =>
            dataAttributes({
                "charts-part": "legend",
                reversed: this.reversed() ?? false,
            }),
        );
        bindBaseAttributes(element, () => ({ role: "group" }));
    }
}
