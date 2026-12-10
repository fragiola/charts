<script module lang="ts">
    import type {
        ChartPointDatum,
        ChartTypes,
        PointShape,
    } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";

    /** A point's state. */
    export interface ChartPointState<T extends ChartTypes = ChartTypes> {
        readonly point: ChartPointDatum<T>;
        /** its series' place among the document's series, from 1 (`data-series-index`) */
        readonly seriesIndex: number;
        readonly selected: boolean;
        readonly hovered: boolean;
    }

    export type ChartPointProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
        ChartPointState<T>,
        SVGCircleElement | SVGPathElement,
        "cx" | "cy" | "d"
    > & {
        point: ChartPointDatum<T>;
        /**
         * the point's shape (default `"circle"`): the cue beside colour that tells one series'
         * points from another's, the same shapes the canvas and WebGL painters draw from the
         * `--charts-series-<n>-point-shape` token. Another shape is a `path` as wide as `2 × r`,
         * and carries `data-shape`
         */
        shape?: PointShape | undefined;
    };
</script>

<!--
    @component
    `Chart.Point`: a point's `circle` at its pixels. Its radius is the `r` attribute, 3 until the app
    gives its own: as a prop (`r={5}`) or in CSS (`r: 5px`, which wins over the attribute). A
    bubble's (a sized scatter's point) is its own radius, `point.r`, until the app gives another.
    With a `shape` that is not a circle it is a `path` of that shape instead, sized by the `r` prop
    alone (a bubble's: its own).
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { pointShapePath } from "@fragiola/charts";
    import {
        useEngineValue,
        useModelValue,
        useSeriesOf,
    } from "../runes/internal.svelte.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        point,
        shape = "circle",
        r,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartPointProps<T> = $props();

    const series = useSeriesOf(() => point.seriesId);
    const selected = useModelValue((state) =>
        state.selection.some(
            (entry) =>
                entry.seriesId === point.seriesId &&
                entry.index === point.index,
        ),
    );
    const hovered = useEngineValue(["hover"], (engine) => {
        const target = engine.get("hover")?.target;
        return (
            target?.seriesId === point.seriesId && target.index === point.index
        );
    });
    const refs = refProps<SVGCircleElement | SVGPathElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartPointState<T>>({
        point,
        seriesIndex: series.current?.index ?? 0,
        selected: selected.current,
        hovered: hovered.current,
    });
    const circle = $derived(shape === "circle");
    const own = $derived.by(() => {
        const attributes = dataAttributes({
            "charts-part": "point",
            "series-id": point.seriesId,
            "series-index": series.current?.index,
            index: point.index,
            shape: circle ? undefined : shape,
            selected: partState.selected,
            hovered: partState.hovered,
        });
        // a bubble's own radius until the app's
        const fallback = point.r ?? 3;
        if (circle) {
            return {
                ...attributes,
                cx: point.px,
                cy: point.py,
                r: r ?? fallback,
            };
        }
        const radius = Number(r ?? fallback);
        return {
            ...attributes,
            d: pointShapePath(
                shape,
                point.px,
                point.py,
                (Number.isFinite(radius) ? radius : fallback) * 2,
            ),
        };
    });
    const attrs: RenderedProps<SVGCircleElement | SVGPathElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: { ...own, ...refs },
        }),
    );
</script>

{#if render}
    {@render render({ props: attrs, state: partState, children: empty })}
{:else if circle}
    <circle {...attrs as RenderedProps<SVGCircleElement>} />
{:else}
    <path {...attrs as RenderedProps<SVGPathElement>} />
{/if}

{#snippet empty()}{/snippet}
