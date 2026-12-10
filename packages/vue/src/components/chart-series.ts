import type { ChartTypes, SeriesKind, SeriesView } from "@fragiola/charts";
import {
    defineComponent,
    h,
    inject,
    provide,
    shallowRef,
    type VNodeChild,
    watch,
} from "vue";
import {
    PlotClipKey,
    SeriesKey,
    useEngineValue,
} from "../composables/internal.ts";
import { useChartSeries } from "../composables/use-chart-series.ts";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import { type RenderSlot, renderElement } from "../utils/render.ts";
import { ChartArea } from "./chart-area.ts";
import { ChartBars } from "./chart-bars.ts";
import { ChartLine } from "./chart-line.ts";
import { ChartPoints } from "./chart-points.ts";
import { ChartRules } from "./chart-rules.ts";

/** The series layer's state. */
export interface ChartSeriesLayerState {
    readonly count: number;
}

export interface ChartSeriesProps extends PrimitiveProps {
    /** only the series of these kinds */
    kind?: SeriesKind | readonly SeriesKind[] | undefined;
    /** the class of each series' `g` (its state is on its `data-*`) */
    itemClass?: unknown;
}

export interface ChartSeriesSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartSeriesLayerState> {
    /**
     * called once per visible series, inside its `g`; a stable slot re-renders only the series
     * whose geometry changed. Without it, each series is drawn by the bare part of its kind: a
     * `Chart.Line`, a `Chart.Area` under its `Chart.Line`, `Chart.Bars`, `Chart.Points`, or a
     * rule's `Chart.Rules` under its `Chart.Points`
     */
    default?: SlotFunction<{ series: SeriesView<T> }>;
}

const NAMES: ScopeNames = ["series"];

/** A series drawn by the bare part of its kind (a layout's series has none). */
const drawByKind = (scope: { series: SeriesView }): VNodeChild => {
    switch (scope.series.kind) {
        case "line":
            return h(ChartLine);
        case "area":
            return [h(ChartArea), h(ChartLine)];
        case "bar":
            return h(ChartBars);
        case "scatter":
            return h(ChartPoints);
        case "rule":
            return [h(ChartRules), h(ChartPoints)];
        default:
            return null;
    }
};

/** One series' `g`, around the call for it. */
const SeriesItem = defineComponent(
    (props: {
        series: SeriesView;
        itemClass?: unknown;
        draw: (scope: never) => VNodeChild;
    }) => {
        const series = shallowRef(props.series);
        watch(
            () => props.series,
            (next) => {
                series.value = next;
            },
        );
        provide(SeriesKey, series);
        const { state, props: own } = useChartSeries(() => props.series);
        return () =>
            renderElement({
                tag: "g",
                attrs:
                    props.itemClass === undefined
                        ? {}
                        : { class: props.itemClass },
                state: state.value,
                props: { ...own.value, "data-charts-part": "series" },
                children: () =>
                    h(MemoCall, {
                        render: props.draw,
                        names: NAMES,
                        a: props.series,
                    }),
            });
    },
    { name: "ChartSeriesItem", props: ["series", "itemClass", "draw"] },
);

/**
 * `Chart.Series`: the series layer (a `g` clipped to the plot), and a `g` per visible series
 * (`data-charts-part="series"`, `data-series-id`, `data-series-index`, `data-kind`,
 * `data-selected`) around the app's slot for it.
 */
export const ChartSeries: ChartComponent<ChartSeriesProps, ChartSeriesSlots> =
    definePrimitive<ChartSeriesProps, ChartSeriesSlots>(
        "Series",
        ["kind", "itemClass", "as"],
        (props, { attrs, slots }) => {
            const clipId = inject(PlotClipKey, undefined);
            const all = useEngineValue(
                ["view"],
                (engine) => engine.get("view").series,
            );
            const render = memoSlot(slots);
            return () => {
                const kind = props.kind;
                const kinds =
                    kind === undefined
                        ? undefined
                        : Array.isArray(kind)
                          ? kind
                          : [kind];
                const series = kinds
                    ? all.value.filter((view) => kinds.includes(view.kind))
                    : all.value;
                const draw = render() ?? drawByKind;
                return renderElement({
                    tag: "g",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state: { count: series.length },
                    props: {
                        "data-charts-part": "series-layer",
                        "clip-path": clipId ? `url(#${clipId})` : undefined,
                    },
                    children: () =>
                        series.map((view) =>
                            h(SeriesItem, {
                                key: view.seriesId,
                                series: view,
                                itemClass: props.itemClass,
                                draw,
                            }),
                        ),
                });
            };
        },
    );
