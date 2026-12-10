<script module lang="ts">
    import type { AnnounceFormatter } from "@fragiola/charts";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The live region's state: the text it holds now. */
    export interface ChartLiveRegionState {
        readonly text: string;
    }

    export type ChartLiveRegionProps = HtmlPartProps<
        ChartLiveRegionState,
        HTMLDivElement,
        "aria-live" | "aria-atomic"
    > & {
        /** the app's sentence for each announcement record (an empty string says nothing) */
        format: AnnounceFormatter;
        /** at most one announcement per this many milliseconds, the first and the last kept (300) */
        throttleMs?: number | undefined;
    };

    const DEFAULT_THROTTLE = 300;
</script>

<!--
    @component
    `Chart.LiveRegion`: a polite, atomic `div` (`role="status"`) holding the app's text for the last
    announcement: the focus on a series (its summary), on a point, back on the chart; a selection;
    a keyboard zoom or pan; the keymap when its key asks for it; a stream's new data. The library
    writes none of the text: `format` turns each record into the app's sentence. Bursts (a key held
    down) are throttled: the first is said at once, the last when the burst settles. Hiding it
    visually is the app's class; it is always rendered, so screen readers know it before it speaks.
-->
<script lang="ts">
    import { untrack } from "svelte";
    import { useChartInternal } from "../utils/context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        format,
        throttleMs,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartLiveRegionProps = $props();

    const internal = useChartInternal();
    let text = $state("");

    $effect(() => {
        const { engine } = internal.chart;
        const wait = throttleMs ?? DEFAULT_THROTTLE;
        return untrack(() => {
            let last = Number.NEGATIVE_INFINITY;
            let timer: ReturnType<typeof setTimeout> | undefined;
            const say = () => {
                timer = undefined;
                last = Date.now();
                const announcement = engine.get("announcement");
                if (!announcement) return;
                const next = format(announcement);
                // the same sentence twice is said again: an assistive technology skips an
                // unchanged region, so a repeat is a new string (a trailing no-break space toggles)
                if (next) text = text === next ? `${next} ` : next;
            };
            // untracked: the engine may change inside an app's effect running a command
            const stop = engine.subscribe((change) =>
                untrack(() => {
                    if (change !== "announcement" || timer !== undefined) return;
                    const left = last + wait - Date.now();
                    if (left <= 0) say();
                    else timer = setTimeout(say, left);
                }),
            );
            return () => {
                stop();
                if (timer !== undefined) clearTimeout(timer);
            };
        });
    });

    const refs = refProps<HTMLDivElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartLiveRegionState>({ text });
    const attrs: RenderedProps<HTMLDivElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({ "charts-part": "live-region" }),
                role: "status",
                "aria-live": "polite",
                "aria-atomic": "true",
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}{text}{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <div {...attrs}>{text}</div>
{/if}
