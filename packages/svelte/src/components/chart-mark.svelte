<script module lang="ts">
    import type { Mark } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";

    /** A mark's state. */
    export interface ChartMarkState {
        readonly mark: Mark;
        readonly selected: boolean;
        /** the pointer is over it */
        readonly hovered: boolean;
        /** it is the keyboard's focused point */
        readonly focused: boolean;
    }

    export type ChartMarkProps = SvgPartProps<
        ChartMarkState,
        SVGPathElement,
        "d"
    > & {
        mark: Mark;
    };

    const same = (
        point: { seriesId: string; index: number } | null | undefined,
        mark: Mark,
    ) => point?.seriesId === mark.seriesId && point.index === mark.index;
</script>

<!--
    @component
    `Chart.Mark`: one mark of the chart's layout as a `path` (a slice, a bar, a cell, a node, a link,
    a region), placed by the core. Its look is the app's: `class` from the state (`data-selected`,
    `data-hovered`, `data-depth`, `data-part`, ...).
-->
<script lang="ts">
    import { markPath } from "@fragiola/charts";
    import { useEngineValue, useModelValue } from "../runes/internal.svelte.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        mark,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartMarkProps = $props();

    const selected = useModelValue((state) =>
        state.selection.some((point) => same(point, mark)),
    );
    const focused = useModelValue((state) => same(state.focusedPoint, mark));
    const hovered = useEngineValue(["hover"], (engine) =>
        same(engine.get("hover")?.target, mark),
    );
    const refs = refProps<SVGPathElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartMarkState>({
        mark,
        selected: selected.current,
        hovered: hovered.current,
        focused: focused.current,
    });
    const attrs: RenderedProps<SVGPathElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "mark",
                    "series-id": mark.seriesId,
                    index: mark.index,
                    shape: mark.shape.type,
                    part: mark.part,
                    depth: mark.depth,
                    selected: partState.selected,
                    hovered: partState.hovered,
                    focused: partState.focused,
                }),
                d: markPath(mark.shape),
                // a polygon's holes, as the canvas and WebGL fill them (a class can still override it)
                ...(mark.shape.type === "polygon"
                    ? { "fill-rule": "evenodd" }
                    : {}),
                ...refs,
            },
        }),
    );
</script>

{#if render}
    {@render render({ props: attrs, state: partState, children: empty })}
{:else}
    <path {...attrs} />
{/if}

{#snippet empty()}{/snippet}
