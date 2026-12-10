<script module lang="ts">
    import type {
        ChartTypes,
        Hover,
        HoverTarget,
        PlotRect,
        TooltipAlign,
        TooltipSide,
    } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";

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

    export type ChartTooltipProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartTooltipState<T>, HTMLDivElement> & {
            /**
             * what it shows: `"point"` (default), the point under the pointer; `"axis"`, every
             * series' point at that place (`state.points`), anchored on the place along the axis
             * and on the pointer across it
             */
            scope?: "point" | "axis" | undefined;
            /** the side of the anchor it opens on (default `"right"`); it flips when it does not fit */
            side?: TooltipSide | undefined;
            /** where it sits along that side: `"start"`, `"center"` (default) or `"end"` */
            align?: TooltipAlign | undefined;
            /** the gap between the anchor and the tooltip, in pixels (default 8) */
            offset?: number | undefined;
            /**
             * the tooltip's content (`{#snippet children(target, state)}`): the app's text for
             * the point, or for `state.points`, with the tooltip's parts or the app's own
             * elements. Without it: a `Chart.TooltipTitle` (the place's value along the axis),
             * then a `Chart.TooltipItem` per point (`data-series-id`, `data-series-index`)
             * holding a marker, the series' id (the app's own string) and its values; the values
             * are written by the `format` of `Chart.Root`, and the title and values are left out
             * without one
             */
            children?:
                | Snippet<[HoverTarget<T>, ChartTooltipState<T>]>
                | undefined;
        };

    const NO_POINTS: readonly HoverTarget[] = Object.freeze([]);
    const NO_SIZE = Object.freeze({ width: 0, height: 0 });
</script>

<!--
    @component
    `Chart.Tooltip`: a `div` over the chart beside the hovered point, rendered only while there is
    one. It is placed by the part: on `side` at `offset` pixels, flipped to the opposite side when
    it would leave the plot, and kept inside the plot (`placeTooltip`), with a structural
    `transform`: no CSS `translate` of the app's is needed, and none is relied on. `data-side` and
    `data-align` say where it ended. Its content, look and words are the app's.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import {
        axisValueText,
        placeTooltip,
        tooltipAnchor,
    } from "@fragiola/charts";
    import { untrack } from "svelte";
    import {
        useEngineValue,
        useModelValue,
        useSeriesOf,
    } from "../runes/internal.svelte.js";
    import { useChartFormat } from "../runes/use-chart-format.svelte.js";
    import { useChartHover } from "../runes/use-chart-hover.svelte.js";
    import {
        attachProps,
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import { setTooltipContext } from "../utils/tooltip-context.js";
    import ChartTooltipItem from "./chart-tooltip-item.svelte";
    import ChartTooltipTitle from "./chart-tooltip-title.svelte";

    let {
        scope = "point",
        side = "right",
        align = "center",
        offset,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartTooltipProps<T> = $props();

    const hover = useChartHover();
    const axisPoints = useEngineValue(["hover", "view"], (engine) =>
        scope === "axis" ? engine.get("hover-points") : NO_POINTS,
    );
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const axisBy = useEngineValue(
        ["view"],
        (engine) => engine.get("view").axisBy,
    );
    const axes = useModelValue((current) => current.axes);
    const format = useChartFormat();
    // one value of an axis as the root's `format` writes it, for the inner parts
    const text = $derived.by(() => {
        const by = format.current;
        if (!by) return undefined;
        const lookup = axisBy.current;
        const all = axes.current;
        return (axisId: string | undefined, value: number): string =>
            axisValueText(by, lookup, all, axisId, value);
    });
    const target = $derived(hover.current?.target ?? axisPoints.current[0]);
    const series = useSeriesOf(() => target?.seriesId);
    const points = $derived(
        scope === "axis" ? axisPoints.current : target ? [target] : NO_POINTS,
    );

    // its own size, read after each render: the placement needs it. Its content may change size
    // with no render of the tooltip (the app's component, an image, a web font): the element is
    // observed too
    let size = $state.raw<{ width: number; height: number }>(NO_SIZE);
    let element: HTMLElement | null = null;
    const measure = () => {
        if (!element) return;
        const width = element.offsetWidth ?? 0;
        const height = element.offsetHeight ?? 0;
        const before = untrack(() => size);
        if (width !== before.width || height !== before.height) {
            size = { width, height };
        }
    };
    const attach = attachProps<HTMLDivElement>((node) => {
        element = node;
        untrack(measure);
        const Observer = node.ownerDocument.defaultView?.ResizeObserver;
        const observer = Observer ? new Observer(measure) : undefined;
        observer?.observe(node);
        return () => {
            observer?.disconnect();
            if (element === node) element = null;
        };
    });

    // one point: on it. Every series at a place: on the place along the axis the series are
    // laid on, and with the pointer across it
    const placed = $derived.by(() => {
        const now = hover.current;
        if (!now || !target) return null;
        return placeTooltip({
            anchor: tooltipAnchor(scope, now, target, series.current),
            size,
            bounds: plot.current,
            side,
            align,
            // the gap's default is the core's: one default for the part and the function
            ...(offset === undefined ? {} : { offset }),
        });
    });
    const partState = $derived.by((): ChartTooltipState<T> | null => {
        const now = hover.current;
        if (!now || !target || !placed) return null;
        return {
            target,
            points,
            scope,
            hover: now,
            plot: plot.current,
            side: placed.side,
            align: placed.align,
        } as ChartTooltipState<T>;
    });
    setTooltipContext({
        get state() {
            return partState as unknown as ChartTooltipState;
        },
        get text() {
            return text;
        },
    });
    // after each render of the tooltip, its size again
    $effect(() => {
        partState;
        measure();
    });
    const refs = refProps<HTMLDivElement>((node) => {
        ref = node;
    });
    const attrs: RenderedProps<HTMLDivElement> | null = $derived.by(() => {
        const state = partState;
        if (!state || !placed) return null;
        return elementProps({
            rest,
            className,
            style,
            state,
            own: {
                ...dataAttributes({
                    "charts-part": "tooltip",
                    "series-id": state.target.seriesId as string,
                    "series-index": series.current?.index,
                    index: state.target.index,
                    scope,
                    side: state.side,
                    align: state.align,
                }),
                ...attach,
                ...refs,
            },
            structural: {
                position: "absolute",
                left: "0px",
                top: "0px",
                transform: `translate(${Math.round(placed.x)}px, ${Math.round(placed.y)}px)`,
                "pointer-events": "none",
            },
        });
    });
</script>

{#snippet content()}
    {#if partState}
        {#if children}
            {@render children(partState.target, partState)}
        {:else}
            {#if text}
                <ChartTooltipTitle />
            {/if}
            {#each partState.points as point (point.seriesId)}
                <ChartTooltipItem point={point as HoverTarget} />
            {/each}
        {/if}
    {/if}
{/snippet}

{#if partState && attrs}
    {#if render}
        {@render render({ props: attrs, state: partState, children: content })}
    {:else}
        <div {...attrs}>{@render content()}</div>
    {/if}
{/if}
