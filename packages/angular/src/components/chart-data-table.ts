import {
    afterNextRender,
    Component,
    computed,
    contentChild,
    Directive,
    effect,
    forwardRef,
    inject,
    input,
    linkedSignal,
    type OnInit,
    output,
    type Signal,
    signal,
    TemplateRef,
    untracked,
} from "@angular/core";
import {
    type AxisDescriptor,
    axisValueText,
    type ChartData,
    type ChartDataTableRow,
    type ChartTableColumn,
    type ChartTableSort,
    type ChartTypes,
    chartDataTable,
    type SeriesDescriptor,
    windowRows,
} from "@fragiola/charts";
import { ChartDataTableHeader } from "../directives/chart-data-table-header.ts";
import { ChartDataTableSort } from "../directives/chart-data-table-sort.ts";
import { CHART_DATA_TABLE } from "../inject/data-table-tokens.ts";
import { CHART_INTERNAL, chartValue, modelValue } from "../inject/internal.ts";
import {
    bindAttributes,
    bindBaseAttributes,
} from "../utils/bind-attributes.ts";
import { bindStructuralStyle } from "../utils/bind-structural-style.ts";
import { ChartOutlet } from "../utils/chart-outlet.ts";
import {
    booleanInput,
    injectHost,
    onDestroy,
    optionalNumber,
} from "../utils/host.ts";
import { injectRenderSoon } from "../utils/render-soon.ts";

/** The data table's state: its columns, the rows there are and the ones rendered now. */
export interface ChartDataTableState<T extends ChartTypes = ChartTypes> {
    /** the series that are its columns, in order (once each, whatever fields follow it) */
    readonly seriesIds: readonly T["seriesId"][];
    readonly rowCount: number;
    /** the first and one-past-last rendered rows */
    readonly start: number;
    readonly end: number;
    /** the sort the rows follow (a `sort` by a series that is no column: by x, its direction) */
    readonly sort: ChartTableSort<T>;
}

/** What the app's template for a row is given: `let-row`. */
export interface ChartDataTableRowContext<T extends ChartTypes = ChartTypes> {
    readonly $implicit: ChartDataTableRow<T>;
    readonly row: ChartDataTableRow<T>;
}

/**
 * `[chartDataTableRowTemplate]`: the app's template for a row's cells, inside `[chartDataTable]`
 * (`<ng-template chartDataTableRowTemplate let-row>`): a row header and a cell per series, with
 * the app's formatted values. It is rendered inside the row's `tr`.
 */
@Directive({ selector: "[chartDataTableRowTemplate]" })
export class ChartDataTableRowTemplate<T extends ChartTypes = ChartTypes> {
    /** @internal */
    readonly template = inject(TemplateRef<ChartDataTableRowContext<T>>);

    static ngTemplateContextGuard<T extends ChartTypes>(
        _template: ChartDataTableRowTemplate<T>,
        _context: unknown,
    ): _context is ChartDataTableRowContext<T> {
        return true;
    }
}

/**
 * `[chartDataTableHeaderTemplate]`: the app's header row cells, inside `[chartDataTable]`
 * (`<ng-template chartDataTableHeaderTemplate>`): a `[chartDataTableHeader]` per column, or the
 * app's own `th`. It is rendered inside the header row's `tr`.
 */
@Directive({ selector: "[chartDataTableHeaderTemplate]" })
export class ChartDataTableHeaderTemplate {
    /** @internal */
    readonly template = inject(TemplateRef<Record<never, never>>);
}

/**
 * `[chartDataTableCaptionTemplate]`: the table's caption as the app's markup, inside
 * `[chartDataTable]`, instead of its `caption` input (`<ng-template chartDataTableCaptionTemplate>`).
 */
@Directive({ selector: "[chartDataTableCaptionTemplate]" })
export class ChartDataTableCaptionTemplate {
    /** @internal */
    readonly template = inject(TemplateRef<Record<never, never>>);
}

const DEFAULT_OVERSCAN = 8;
const NO_CONTEXT = Object.freeze({});

/** The scroll position, the view's height and where the rows start in the scrolled content. */
interface ScrollPlace {
    readonly top: number;
    readonly height: number;
    readonly offset: number;
}

const NO_SCROLL: ScrollPlace = Object.freeze({ top: 0, height: 0, offset: 0 });

/** A default cell: its `data-*` and its value, written by the root's `format`. */
interface ValueCell {
    readonly seriesId: string;
    readonly field: string | undefined;
    readonly seriesIndex: number | undefined;
    readonly index: number | undefined;
    readonly text: string;
}

/** A rendered row: its key, its place, the app's context, or the default cells' values. */
interface RenderedRow {
    readonly id: number;
    readonly position: number;
    readonly context: ChartDataTableRowContext;
    readonly header: string;
    readonly cells: readonly ValueCell[];
}

const sameSorting = (
    a: ReturnType<typeof chartDataTable.sort>,
    b: ReturnType<typeof chartDataTable.sort>,
) =>
    a.column === b.column &&
    a.sort.seriesId === b.sort.seriesId &&
    a.sort.field === b.sort.field &&
    a.sort.direction === b.sort.direction;

let captions = 0;

/**
 * `[chartDataTable]`: the chart's series as one `table` in the app's scrolling `div`, the
 * accessible alternative to the marks, whatever draws them (it reads the data store, not a
 * painter). Several series are joined on x: a row per x, a column per series (and one more per
 * field its data has: a range's `base`, right after it), and a row per point where a series has
 * several at one x. Its columns sort (`[chartDataTableHeader]` carries
 * `aria-sort`, `[chartDataTableSort]` is its button; `[(sort)]`, `defaultSort`, `(sortChange)`).
 * Only the rows in view are rendered, a million points or ten: `aria-rowcount` and
 * `aria-rowindex` give the real size and places, and spacer rows keep the scroll height. Its
 * height (`class`), caption, header and cells are the app's; without them it draws the default
 * structure, with the values the root's `format` writes. Inside `[chartRoot]` it reads the
 * chart's data; beside it, the same store through `data`.
 *
 * ```html
 * <div chartDataTable [rowHeight]="24" caption="Revenue per month" class="h-60">
 *     <ng-template chartDataTableRowTemplate let-row>
 *         <th scope="row">{{ row.key }}</th>
 *         @for (cell of row.cells; track cell.seriesId) {<td>{{ cell.value }}</td>}
 *     </ng-template>
 * </div>
 * ```
 */
@Component({
    selector: "[chartDataTable]",
    exportAs: "chartDataTable",
    imports: [ChartDataTableHeader, ChartDataTableSort, ChartOutlet],
    providers: [
        {
            provide: CHART_DATA_TABLE,
            useFactory: () => inject(forwardRef(() => ChartDataTable)).context,
        },
    ],
    template: `<table data-charts-part="data-table-table" [attr.aria-rowcount]="state().rowCount + headerRows()">@if (captioned()) {<caption [id]="captionId" data-charts-part="data-table-caption">@if (captionTemplate(); as given) {<ng-container [chartOutlet]="given.template" [chartOutletContext]="noContext" />} @else {{{ caption() }}}</caption>}@if (headerRows()) {<thead data-charts-part="data-table-head"><tr data-charts-part="data-table-header-row" aria-rowindex="1">@if (headerTemplate(); as given) {<ng-container [chartOutlet]="given.template" [chartOutletContext]="noContext" />} @else {@if (xName() !== undefined) {<th chartDataTableHeader><button chartDataTableSort>{{ xName() }}</button></th>} @else {<td data-charts-part="data-table-header" [attr.data-axis-id]="columns()[0]?.alongAxisId" [attr.data-sorted]="state().sort.seriesId === undefined ? state().sort.direction : undefined"></td>}@for (column of columns(); track $index) {<th chartDataTableHeader [seriesId]="column.seriesId" [field]="column.field"><button chartDataTableSort>{{ column.field ?? column.seriesId }}</button></th>}}</tr></thead>}<tbody data-charts-part="data-table-body"><tr aria-hidden="true" data-charts-part="data-table-spacer" [style.height.px]="windowed().before"></tr>@for (row of rows(); track row.id) {<tr data-charts-part="data-table-row" [attr.data-row]="row.position" [attr.aria-rowindex]="row.position + 1 + headerRows()" [style.height.px]="rowHeight()">@if (rowTemplate(); as given) {<ng-container [chartOutlet]="given.template" [chartOutletContext]="row.context" />} @else {<th scope="row" data-charts-part="data-table-row-header">{{ row.header }}</th>@for (cell of row.cells; track $index) {<td data-charts-part="data-table-cell" [attr.data-series-id]="cell.seriesId" [attr.data-field]="cell.field" [attr.data-series-index]="cell.seriesIndex" [attr.data-index]="cell.index" [attr.data-empty]="cell.index === undefined ? '' : undefined">{{ cell.text }}</td>}}</tr>}<tr aria-hidden="true" data-charts-part="data-table-spacer" [style.height.px]="windowed().after"></tr></tbody></table>`,
})
export class ChartDataTable<T extends ChartTypes = ChartTypes>
    implements OnInit
{
    /**
     * the series that are the table's columns, joined on x (default: every series of the
     * chart's document, in order; required beside a chart, with `data`); compared by content
     */
    readonly seriesIds = input<readonly T["seriesId"][] | undefined>();
    /** the data store, for a table outside `[chartRoot]` (inside, the chart's) */
    readonly data = input<ChartData<T> | undefined>();
    /** every row's height in pixels: the rows are virtualised, so it is fixed */
    readonly rowHeight = input.required<number, unknown>({
        transform: (value: unknown) => optionalNumber(value) ?? 0,
    });
    /** rows rendered past each edge of the scrolled view (8) */
    readonly overscan = input<number | undefined, unknown>(undefined, {
        transform: optionalNumber,
    });
    /**
     * how the rows are sorted, when the app holds it (`[(sort)]`). A sort by a series that is not
     * one of the table's columns is ignored: the rows are sorted by x in its direction, and the x
     * header says so
     */
    readonly sort = input<ChartTableSort<T> | undefined>();
    /**
     * how the rows are sorted at first (default: by x, ascending; descending when the axis the
     * first series is laid along is `reversed`, so the rows read as the chart does)
     */
    readonly defaultSort = input<ChartTableSort<T> | undefined>();
    /**
     * the table's caption, the app's words (or a `chartDataTableCaptionTemplate`): rendered in a
     * `caption`, which names the table and the scrolling region around it
     */
    readonly caption = input<string | undefined>();
    /**
     * whether the table has a header row (default true): the app's
     * `chartDataTableHeaderTemplate`, or inside `[chartRoot]` a sortable header per column,
     * labelled with the app's own strings as the default legend is: each series' id, a field's
     * column its field's name as the store holds it (`base`), and for the x column the x field of a chart made from rows, else the x axis' id when the app gave one
     * (an axis with no `id` in the document has a made-up one: its header is a nameless `td`,
     * with no sort button; give a header template to name it). Beside a chart there is no default
     * header
     */
    readonly headerRow = input<boolean, unknown>(true, {
        transform: booleanInput,
    });
    /** a `[chartDataTableSort]` was activated: the sort it asks for (`[(sort)]`) */
    readonly sortChange = output<ChartTableSort<T>>();

    /** the table's state */
    readonly state: Signal<ChartDataTableState<T>>;

    /** @internal */
    readonly context;
    /** @internal */
    protected readonly rowTemplate = contentChild(ChartDataTableRowTemplate);
    /** @internal */
    protected readonly headerTemplate = contentChild(
        ChartDataTableHeaderTemplate,
    );
    /** @internal */
    protected readonly captionTemplate = contentChild(
        ChartDataTableCaptionTemplate,
    );
    /** @internal */
    protected readonly captionId = `chart-data-table-caption-${++captions}`;
    /** @internal */
    protected readonly noContext = NO_CONTEXT;
    /** @internal */
    protected readonly columns: Signal<readonly ChartTableColumn[]>;
    /** @internal */
    protected readonly captioned: Signal<boolean>;
    /** @internal */
    protected readonly headerRows: Signal<number>;
    /** @internal */
    protected readonly xName: Signal<string | undefined>;
    /** @internal */
    protected readonly windowed: Signal<ReturnType<typeof windowRows>>;
    /** @internal */
    protected readonly rows: Signal<readonly RenderedRow[]>;

    private readonly internal = inject(CHART_INTERNAL, { optional: true });

    constructor() {
        const element = injectHost<HTMLElement>();
        const internal = this.internal;
        const renderSoon = injectRenderSoon();
        const props = this as unknown as ChartDataTable<ChartTypes>;
        const data = computed(
            (): ChartData | undefined =>
                props.data() ?? internal?.current().data,
        );
        const series: Signal<readonly SeriesDescriptor[] | undefined> = internal
            ? modelValue(internal, (state) => state.series)
            : computed(() => undefined);
        const axes: Signal<readonly AxisDescriptor[] | undefined> = internal
            ? modelValue(internal, (state) => state.axes)
            : computed(() => undefined);

        // the join, kept across appends (a stream extends it by what it appended); any other
        // change, or one made before the table listened, joins again
        const joiner = chartDataTable.joiner();
        const changes = signal(0);

        // the columns: the given series (compared by content), or the document's, each with its
        // stored fields after it; the same array while they are the same (an append keeps the
        // join it extends)
        const idsKey = computed(() => props.seriesIds()?.join("\u0000"));
        let kept: readonly ChartTableColumn[] | undefined;
        const columns = computed(() => {
            idsKey();
            // a change of the data may add a field
            changes();
            const descriptors = series();
            const given = axes();
            const store = data();
            kept = untracked(() =>
                chartDataTable.columns(
                    props.seriesIds(),
                    descriptors,
                    given,
                    store,
                    kept,
                ),
            );
            return kept;
        });
        this.columns = columns;
        effect((onCleanup) => {
            const store = data();
            if (!store) return;
            untracked(() =>
                onCleanup(
                    store.subscribe((_id, change) => {
                        joiner.heard(change);
                        changes.update((count) => count + 1);
                    }),
                ),
            );
        });
        const joined = computed(() => {
            changes();
            const store = data();
            const sources = columns();
            return untracked(() => joiner.join(store as ChartData, sources));
        });

        // until a sort is chosen, the rows follow the axis the first series is laid along; a
        // sort by a series that is not a column is by x, in its direction
        const ownSort = linkedSignal<ChartTableSort | undefined>(() =>
            untracked(props.defaultSort),
        );
        const sorting = computed(
            () =>
                chartDataTable.sort(
                    props.sort() ?? ownSort(),
                    columns(),
                    axes(),
                ),
            { equal: sameSorting },
        );
        const order = computed(() => {
            const { sort, column } = sorting();
            return chartDataTable.order(joined(), sort, column);
        });
        this.context = {
            sort: computed(() => sorting().sort),
            setSort: (next: ChartTableSort) => {
                ownSort.set(next);
                props.sortChange.emit(next);
                // the new order before the next task, as a change of the chart
                renderSoon();
            },
            columns,
        };

        // the scroll position, the view's height, and where the rows start in the scrolled
        // content (below the caption and a header that is not sticky: the view's top shows rows
        // only once they are scrolled past)
        const scroll = signal<ScrollPlace>(NO_SCROLL, {
            equal: (a, b) =>
                a.top === b.top &&
                a.height === b.height &&
                a.offset === b.offset,
        });
        let stopMeasuring: (() => void) | undefined;
        onDestroy(() => stopMeasuring?.());
        afterNextRender(() => {
            let offset = 0;
            const measure = () =>
                scroll.set({
                    top: element.scrollTop,
                    height: element.clientHeight,
                    offset,
                });
            // the rows' start moves only when the table's size does: read then, not on each scroll
            const resized = () => {
                const spacer = element.querySelector(
                    '[data-charts-part="data-table-spacer"]',
                );
                offset = spacer
                    ? Math.max(
                          0,
                          spacer.getBoundingClientRect().top -
                              element.getBoundingClientRect().top -
                              element.clientTop +
                              element.scrollTop,
                      )
                    : 0;
                measure();
            };
            resized();
            element.addEventListener("scroll", measure, { passive: true });
            const view = element.ownerDocument.defaultView;
            const resize = view?.ResizeObserver
                ? new view.ResizeObserver(resized)
                : undefined;
            resize?.observe(element);
            const table = element.querySelector("table");
            if (table) resize?.observe(table);
            stopMeasuring = () => {
                element.removeEventListener("scroll", measure);
                resize?.disconnect();
            };
        });

        // the header: the app's, or inside a chart the default one, named with the app's own
        // strings (beside a chart there are none)
        this.captioned = computed(
            () =>
                props.caption() !== undefined ||
                this.captionTemplate() !== undefined,
        );
        this.headerRows = computed(() =>
            props.headerRow() &&
            (this.headerTemplate() !== undefined || internal !== null)
                ? 1
                : 0,
        );
        this.xName = computed(() =>
            chartDataTable.xName(columns(), internal?.names() ?? null),
        );

        const rowCount = computed(() => joined().join.rowCount);
        this.windowed = computed(() =>
            windowRows({
                rowCount: rowCount(),
                rowHeight: props.rowHeight(),
                scrollTop: scroll().top - scroll().offset,
                viewHeight: scroll().height,
                overscan: props.overscan() ?? DEFAULT_OVERSCAN,
            }),
        );

        // the values the default cells write: the root's `format`, over the axes as drawn (read
        // only when there is a format to write with)
        const axisBy = internal
            ? chartValue(
                  internal,
                  ["view"],
                  (chart) => chart.engine.get("view").axisBy,
              )
            : undefined;
        const write = (axisId: string | undefined, value: number): string =>
            axisValueText(
                internal?.chartFormat(),
                axisBy?.(),
                axes(),
                axisId,
                value,
            );
        this.rows = computed(() => {
            const sources = columns();
            const current = joined();
            const sorted = order();
            const own = this.rowTemplate() !== undefined;
            const { start, end } = this.windowed();
            const rows: RenderedRow[] = [];
            for (let position = start; position < end; position++) {
                const row = chartDataTable.row(
                    current,
                    sorted,
                    position,
                    sources,
                );
                rows.push({
                    id: sorted.rowAt(position),
                    position,
                    context: { $implicit: row, row },
                    header: own ? "" : write(sources[0]?.alongAxisId, row.key),
                    cells: own
                        ? []
                        : row.cells.map((cell, column) => ({
                              seriesId: cell.seriesId,
                              field: cell.field,
                              seriesIndex: sources[column]?.seriesIndex,
                              index: cell.index,
                              text: write(
                                  sources[column]?.valueAxisId,
                                  cell.value,
                              ),
                          })),
                });
            }
            return rows;
        });

        this.state = computed(() => {
            const { start, end } = this.windowed();
            return {
                seriesIds: [
                    ...new Set(columns().map((source) => source.seriesId)),
                ],
                rowCount: rowCount(),
                start,
                end,
                sort: sorting().sort,
            } as unknown as ChartDataTableState<T>;
        });

        bindAttributes(element, () => ({ "data-charts-part": "data-table" }));
        // a scrolling region is reached and scrolled by keyboard; its name is the caption
        bindBaseAttributes(element, () => {
            const captioned = this.captioned();
            return {
                tabindex: "0",
                role: captioned ? "region" : undefined,
                "aria-labelledby": captioned ? this.captionId : undefined,
            };
        });
        bindStructuralStyle(element, () => ({ overflow: "auto" }));
    }

    ngOnInit(): void {
        if (!this.data() && !this.internal) {
            throw new Error(
                "[chartDataTable] must be inside [chartRoot] or get `data`",
            );
        }
    }
}
