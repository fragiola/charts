import {
    afterEveryRender,
    Component,
    computed,
    forwardRef,
    inject,
    input,
    type Signal,
    signal,
} from "@angular/core";
import {
    axisValueText,
    type ChartTypes,
    type Hover,
    type HoverTarget,
    type PlotRect,
    placeTooltip,
    pointValues,
    type SeriesView,
    type TooltipAlign,
    type TooltipSide,
    tooltipAnchor,
} from "@fragiola/charts";
import {
    type ChartFormat,
    injectChartFormat,
} from "../inject/inject-chart-format.ts";
import { chartView } from "../inject/inject-chart-view.ts";
import {
    engineValue,
    injectChartInternal,
    modelValue,
    seriesOf,
} from "../inject/internal.ts";
import {
    CHART_TOOLTIP,
    type TooltipContext,
} from "../inject/tooltip-tokens.ts";
import { bindAttributes, dataAttributes } from "../utils/bind-attributes.ts";
import { bindPresence } from "../utils/bind-presence.ts";
import { bindStructuralStyle } from "../utils/bind-structural-style.ts";
import { injectHost, onDestroy, optionalNumber } from "../utils/host.ts";

/** The tooltip's state. */
export interface ChartTooltipState<T extends ChartTypes = ChartTypes> {
    /** the point under the pointer (with `scope="axis"` and none: the first of `points`) */
    readonly target: HoverTarget<T>;
    /**
     * the points the tooltip is for: the one under the pointer (`scope="point"`), or every
     * visible series' point at its place on the category or x axis (`scope="axis"`), in the
     * series' order
     */
    readonly points: readonly HoverTarget<T>[];
    readonly scope: "point" | "axis";
    readonly hover: Hover<T>;
    readonly plot: PlotRect;
    /** the side of its anchor the tooltip is on: the one asked for, or the opposite after a flip */
    readonly side: TooltipSide;
    readonly align: TooltipAlign;
}

const NO_POINTS: readonly HoverTarget[] = Object.freeze([]);
const NO_SIZE = Object.freeze({ width: 0, height: 0 });

/** @internal What the default content shows for a point. */
interface TooltipItem {
    readonly point: HoverTarget;
    readonly series: SeriesView | undefined;
    readonly value: string | undefined;
    /** the other values its series draws (a range's `base`), written */
    readonly fields: readonly {
        readonly field: string;
        readonly value: string;
    }[];
}

/**
 * `[chartTooltip]`: a `div` (the app's) over the chart beside the hovered point, in the document
 * only while there is one. It is placed by the part: on `side` at `offset` pixels, flipped to the
 * opposite side when it would leave the plot, and kept inside the plot (`placeTooltip`), with a
 * structural `transform`. `data-side` and `data-align` say where it ended. Its content, look and
 * words are the app's, read from its state (`#tooltip="chartTooltip"`, `tooltip.state()?.points`),
 * with the tooltip's parts on the app's elements (`[chartTooltipTitle]`, `[chartTooltipItem]`,
 * ...) or its own. With no content of the app's: the place's value along the axis
 * (`tooltip-title`), then per point a `tooltip-item` (`data-series-id`, `data-series-index`)
 * holding a marker, the series' id (the app's own string) and its values, the same markup those
 * parts render; the values are written by the `format` of `[chartRoot]`, and the title and values
 * are left out without one.
 */
@Component({
    selector: "[chartTooltip]",
    exportAs: "chartTooltip",
    providers: [
        {
            provide: CHART_TOOLTIP,
            useFactory: (): TooltipContext =>
                inject(forwardRef(() => ChartTooltip)).context,
        },
    ],
    template: `<ng-content>@if (format()) {<div data-charts-part="tooltip-title">{{ title() }}</div>}@for (item of items(); track item.point.seriesId) {<div data-charts-part="tooltip-item" [attr.data-series-id]="item.point.seriesId" [attr.data-series-index]="item.series?.index" [attr.data-kind]="item.series?.kind" [attr.data-target]="item.point.seriesId === state()?.target?.seriesId ? '' : null"><span data-charts-part="tooltip-marker" aria-hidden="true"></span><span data-charts-part="tooltip-label">{{ item.point.seriesId }}</span>@if (item.value !== undefined) {<span data-charts-part="tooltip-value">{{ item.value }}</span>}@for (field of item.fields; track field.field) {<span data-charts-part="tooltip-value" [attr.data-field]="field.field">{{ field.value }}</span>}</div>}</ng-content>`,
})
export class ChartTooltip<T extends ChartTypes = ChartTypes> {
    /**
     * what it shows: `"point"` (default), the point under the pointer; `"axis"`, every series'
     * point at that place (`state().points`), anchored on the place along the axis and on the
     * pointer across it
     */
    readonly scope = input<"point" | "axis" | undefined>();
    /** the side of the anchor it opens on (default `"right"`); it flips when it does not fit */
    readonly side = input<TooltipSide | undefined>();
    /** where it sits along that side: `"start"`, `"center"` (default) or `"end"` */
    readonly align = input<TooltipAlign | undefined>();
    /** the gap between the anchor and the tooltip, in pixels (default 8) */
    readonly offset = input<number | undefined, unknown>(undefined, {
        transform: optionalNumber,
    });
    /** the tooltip's state, null while there is no point */
    readonly state: Signal<ChartTooltipState<T> | null>;
    /** @internal */
    protected readonly format = injectChartFormat();
    /** @internal */
    protected readonly title: Signal<string>;
    /** @internal */
    protected readonly items: Signal<readonly TooltipItem[]>;
    /** @internal What the inner parts read. */
    readonly context: TooltipContext;

    constructor() {
        const element = injectHost<HTMLElement>();
        const internal = injectChartInternal();
        const hover = engineValue(internal, ["hover"], (engine) =>
            engine.get("hover"),
        );
        const axisPoints = engineValue(internal, ["hover", "view"], (engine) =>
            this.scope() === "axis" ? engine.get("hover-points") : NO_POINTS,
        );
        const target = computed(() => hover()?.target ?? axisPoints()[0]);
        const plot = engineValue(
            internal,
            ["view"],
            (engine) => engine.get("view").plot,
        );
        const series = seriesOf(internal, () => target()?.seriesId);
        const size = signal<{ width: number; height: number }>(NO_SIZE);
        const measure = () => {
            if (!element.isConnected) return;
            const width = element.offsetWidth ?? 0;
            const height = element.offsetHeight ?? 0;
            const before = size();
            if (width !== before.width || height !== before.height) {
                size.set({ width, height });
            }
        };
        afterEveryRender({ read: measure });
        const Observer = element.ownerDocument.defaultView?.ResizeObserver;
        const observer = Observer ? new Observer(measure) : undefined;
        observer?.observe(element);
        onDestroy(() => observer?.disconnect());
        const points = computed(() =>
            this.scope() === "axis"
                ? axisPoints()
                : target()
                  ? [target() as HoverTarget]
                  : NO_POINTS,
        );
        this.state = computed((): ChartTooltipState | null => {
            const now = hover();
            const point = target();
            if (!now || !point) return null;
            const scope = this.scope() ?? "point";
            const offset = this.offset();
            const placed = placeTooltip({
                anchor: tooltipAnchor(scope, now, point, series()),
                size: size(),
                bounds: plot(),
                side: this.side() ?? "right",
                align: this.align() ?? "center",
                ...(offset === undefined ? {} : { offset }),
            });
            return {
                target: point,
                points: points(),
                scope,
                hover: now,
                plot: plot(),
                side: placed.side,
                align: placed.align,
                x: placed.x,
                y: placed.y,
            } as ChartTooltipState & { x: number; y: number };
        }) as unknown as Signal<ChartTooltipState<T> | null>;

        // the default content: the values the root's `format` writes
        const view = chartView(internal);
        const axes = modelValue(internal, (state) => state.axes);
        const write = (
            axisId: string | undefined,
            value: number,
            by: ChartFormat,
        ): string => axisValueText(by, view().axisBy, axes(), axisId, value);
        const text = computed(() => {
            const by = this.format() as ChartFormat | undefined;
            return by
                ? (axisId: string | undefined, value: number) =>
                      write(axisId, value, by)
                : undefined;
        });
        const seriesView = (point: HoverTarget) =>
            view().series.find((entry) => entry.seriesId === point.seriesId);
        this.title = computed(() => {
            const state = this.state() as ChartTooltipState | null;
            const by = this.format() as ChartFormat | undefined;
            if (!state || !by) return "";
            const place = pointValues(state.target, seriesView(state.target));
            return write(place.alongAxisId, place.along, by);
        });
        this.items = computed(() => {
            const state = this.state() as ChartTooltipState | null;
            const by = this.format() as ChartFormat | undefined;
            if (!state) return [];
            return state.points.map((point) => {
                const drawn = seriesView(point);
                const values = pointValues(point, drawn);
                return {
                    point,
                    series: drawn,
                    value: by
                        ? write(values.valueAxisId, values.value, by)
                        : undefined,
                    fields: by
                        ? values.fields.map((field) => ({
                              field: field.field,
                              value: write(field.axisId, field.value, by),
                          }))
                        : [],
                };
            });
        });

        this.context = {
            state: this.state as unknown as Signal<ChartTooltipState | null>,
            title: this.title,
            text,
        };

        bindPresence(element, () => this.state() !== null);
        bindAttributes(element, () => {
            const state = this.state() as ChartTooltipState | null;
            if (!state) return { "data-charts-part": "tooltip" };
            return dataAttributes({
                "charts-part": "tooltip",
                "series-id": state.target.seriesId,
                "series-index": series()?.index,
                index: state.target.index,
                scope: state.scope,
                side: state.side,
                align: state.align,
            });
        });
        bindStructuralStyle(element, () => {
            const state = this.state() as
                | (ChartTooltipState & { x: number; y: number })
                | null;
            return {
                position: "absolute",
                left: "0px",
                top: "0px",
                transform: state
                    ? `translate(${Math.round(state.x)}px, ${Math.round(state.y)}px)`
                    : undefined,
                pointerEvents: "none",
            };
        });
    }
}
