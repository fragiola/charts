import { computed, Directive, inject, input, type Signal } from "@angular/core";
import {
    type ChartTypes,
    chartDataTable,
    type SortDirection,
} from "@fragiola/charts";
import {
    CHART_DATA_TABLE,
    CHART_DATA_TABLE_HEADER,
} from "../inject/data-table-tokens.ts";
import {
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/** A column header's state. */
export interface ChartDataTableHeaderState<T extends ChartTypes = ChartTypes> {
    /** the series it heads; undefined: the x column */
    readonly seriesId: T["seriesId"] | undefined;
    /** the series' field its column holds (`"base"`, `data-field`); undefined: its values */
    readonly field: string | undefined;
    /** the series' place among the chart's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number | undefined;
    /**
     * the axis the column's values are on, when the table is in a chart: the x column's is the
     * axis the series are joined on (`data-axis-id`)
     */
    readonly axisId: T["axisId"] | undefined;
    /** how the table is sorted by this column; undefined: it is sorted by another */
    readonly sorted: SortDirection | undefined;
}

/**
 * `[chartDataTableHeader]`: a column header of `[chartDataTable]` (the app's `th`, with
 * `scope="col"` unless the app gives its own), in its header template. It carries `aria-sort` and
 * `data-sorted` while the table is sorted by its column, `data-series-id` / `data-series-index`
 * for a series' column, `data-field` for the column of one of its fields (`"base"`), and
 * `data-axis-id`. Its content is the app's column name, in a
 * `[chartDataTableSort]` button to sort by it.
 */
@Directive({
    selector: "[chartDataTableHeader]",
    exportAs: "chartDataTableHeader",
    providers: [
        {
            provide: CHART_DATA_TABLE_HEADER,
            useFactory: () => inject(ChartDataTableHeader).column,
        },
    ],
})
export class ChartDataTableHeader<T extends ChartTypes = ChartTypes> {
    /** the series this column holds; leave it out for the x column */
    readonly seriesId = input<T["seriesId"] | undefined>();
    /** the series' field this column holds (`"base"`); leave it out for its values */
    readonly field = input<string | undefined>();
    /** the header's state */
    readonly state: Signal<ChartDataTableHeaderState<T>>;
    /** @internal the column it heads, for its sort button */
    readonly column: Signal<{
        readonly seriesId: string | undefined;
        readonly field: string | undefined;
    }>;

    constructor() {
        const element = injectHost<HTMLTableCellElement>();
        const table = inject(CHART_DATA_TABLE, { optional: true });
        if (!table) {
            throw new Error(
                "[chartDataTableHeader] must be inside the header of [chartDataTable]",
            );
        }
        this.column = computed(
            () => ({
                seriesId: this.seriesId() as string | undefined,
                field: this.field(),
            }),
            {
                equal: (a, b) =>
                    a.seriesId === b.seriesId && a.field === b.field,
            },
        );
        this.state = computed(() => {
            const { seriesId, field } = this.column();
            const { seriesIndex, axisId, sorted } = chartDataTable.header(
                table.columns(),
                table.sort(),
                seriesId,
                field,
            );
            return {
                seriesId,
                field,
                seriesIndex,
                axisId,
                sorted,
            } as ChartDataTableHeaderState<T>;
        });
        bindAttributes(element, () => {
            const state = this.state();
            return {
                ...dataAttributes({
                    "charts-part": "data-table-header",
                    "series-id": state.seriesId as string | undefined,
                    field: state.field,
                    "series-index": state.seriesIndex,
                    "axis-id": state.axisId as string | undefined,
                    sorted: state.sorted,
                }),
                "aria-sort": state.sorted,
            };
        });
        bindBaseAttributes(element, () => ({ scope: "col" }));
    }
}
