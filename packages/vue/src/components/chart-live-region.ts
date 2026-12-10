import type { AnnounceFormatter } from "@fragiola/charts";
import { onScopeDispose, shallowRef, watch } from "vue";
import { useChartInternal } from "../composables/internal.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    onClient,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";

/** The live region's state: the text it holds now. */
export interface ChartLiveRegionState {
    readonly text: string;
}

export interface ChartLiveRegionProps extends PrimitiveProps {
    /** the app's sentence for each announcement record (an empty string says nothing) */
    format: AnnounceFormatter;
    /** at most one announcement per this many milliseconds, the first and the last kept (300) */
    throttleMs?: number | undefined;
}

export type ChartLiveRegionSlots = RenderSlot<ChartLiveRegionState>;

const DEFAULT_THROTTLE = 300;

/**
 * `Chart.LiveRegion`: a polite, atomic `div` (`role="status"`) holding the app's text for the
 * last announcement: the focus on a series, on a point, back on the chart; a selection; a
 * keyboard zoom or pan; the keymap when its key asks for it; a stream's new data. The library
 * writes none of the text: `format` turns each record into the app's sentence. Bursts (a key held
 * down) are throttled: the first is said at once, the last when the burst settles. Hiding it
 * visually is the app's class; it is always rendered, so screen readers know it before it speaks.
 */
export const ChartLiveRegion: ChartComponent<
    ChartLiveRegionProps,
    ChartLiveRegionSlots
> = definePrimitive<ChartLiveRegionProps, ChartLiveRegionSlots>(
    "LiveRegion",
    ["format", "throttleMs", "as"],
    (props, { attrs, slots }) => {
        const internal = useChartInternal();
        const text = shallowRef("");
        onClient(() => {
            const stop = watch(
                [() => internal.current.value.engine, () => props.throttleMs],
                ([engine, throttleMs], _, onCleanup) => {
                    const wait = throttleMs ?? DEFAULT_THROTTLE;
                    let last = Number.NEGATIVE_INFINITY;
                    let timer: ReturnType<typeof setTimeout> | undefined;
                    const say = () => {
                        timer = undefined;
                        last = Date.now();
                        const announcement = engine.get("announcement");
                        if (!announcement) return;
                        const next = props.format(announcement);
                        // the same sentence twice is said again: an assistive technology skips
                        // an unchanged region, so a repeat is a new string (a trailing no-break
                        // space toggles)
                        if (next) {
                            text.value =
                                text.value === next ? `${next}\u00a0` : next;
                        }
                    };
                    const unsubscribe = engine.subscribe((change) => {
                        if (change !== "announcement" || timer !== undefined) {
                            return;
                        }
                        const left = last + wait - Date.now();
                        if (left <= 0) say();
                        else timer = setTimeout(say, left);
                    });
                    onCleanup(() => {
                        unsubscribe();
                        if (timer !== undefined) clearTimeout(timer);
                    });
                },
                { immediate: true },
            );
            onScopeDispose(stop);
        });
        return () =>
            renderElement({
                tag: "div",
                as: props.as,
                attrs,
                render: slots.render,
                state: { text: text.value },
                props: {
                    ...dataAttributes({ "charts-part": "live-region" }),
                    role: "status",
                    "aria-live": "polite",
                    "aria-atomic": "true",
                },
                children: () => text.value,
            });
    },
);
