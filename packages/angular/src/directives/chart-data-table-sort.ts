import { computed, Directive, inject, type Signal } from "@angular/core";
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

/** A sort button's state. */
export interface ChartDataTableSortState<T extends ChartTypes = ChartTypes> {
    /** the series whose column it sorts; undefined: the x column */
    readonly seriesId: T["seriesId"] | undefined;
    /** the series' field its column holds (`"base"`, `data-field`); undefined: its values */
    readonly field: string | undefined;
    /** how the table is sorted by its column; undefined: it is sorted by another */
    readonly sorted: SortDirection | undefined;
}

/**
 * `[chartDataTableSort]`: the app's `button` in a `[chartDataTableHeader]` that sorts the table by
 * that column: ascending, then descending on the next press (before the app's own `(click)`). The
 * header says the order (`aria-sort`); the button carries `data-sorted` for the app's arrow. Its
 * content, the column's name, is the app's.
 */
@Directive({
    selector: "[chartDataTableSort]",
    exportAs: "chartDataTableSort",
    host: { "(click)": "sortBy()" },
})
export class ChartDataTableSort<T extends ChartTypes = ChartTypes> {
    /** the button's state */
    readonly state: Signal<ChartDataTableSortState<T>>;
    /** sorts the table by the column (what a click does) */
    readonly sortBy: () => void;

    constructor() {
        const element = injectHost<HTMLButtonElement>();
        const table = inject(CHART_DATA_TABLE, { optional: true });
        const header = inject(CHART_DATA_TABLE_HEADER, { optional: true });
        if (!table || !header) {
            throw new Error(
                "[chartDataTableSort] must be inside [chartDataTableHeader]",
            );
        }
        this.state = computed(() => {
            const { seriesId, field } = header();
            const sort = table.sort();
            return {
                seriesId,
                field,
                sorted:
                    sort.seriesId === seriesId && sort.field === field
                        ? sort.direction
                        : undefined,
            } as ChartDataTableSortState<T>;
        });
        this.sortBy = () => {
            const { seriesId, field } = header();
            table.setSort(
                chartDataTable.nextSort(table.sort(), seriesId, field),
            );
        };
        bindAttributes(element, () => {
            const state = this.state();
            return dataAttributes({
                "charts-part": "data-table-sort",
                "series-id": state.seriesId as string | undefined,
                field: state.field,
                sorted: state.sorted,
            });
        });
        bindBaseAttributes(element, () => ({ type: "button" }));
    }
}
