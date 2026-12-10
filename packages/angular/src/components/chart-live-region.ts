import {
    Component,
    computed,
    effect,
    input,
    type Signal,
    signal,
    untracked,
} from "@angular/core";
import type { AnnounceFormatter } from "@fragiola/charts";
import { injectChartInternal } from "../inject/internal.ts";
import {
    bindAttributes,
    bindBaseAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost, optionalNumber } from "../utils/host.ts";

/** The live region's state: the text it holds now. */
export interface ChartLiveRegionState {
    readonly text: string;
}

const DEFAULT_THROTTLE = 300;

/**
 * `[chartLiveRegion]`: a polite, atomic `div` (`role="status"`) holding the app's text for the
 * last announcement: the focus on a series, on a point, back on the chart; a selection; a
 * keyboard zoom or pan; the keymap when its key asks for it; a stream's new data. The library
 * writes none of the text: `format` turns each record into the app's sentence. Bursts (a key held
 * down) are throttled: the first is said at once, the last when the burst settles. Hiding it
 * visually is the app's class; it is always rendered, so screen readers know it before it speaks.
 */
@Component({
    selector: "[chartLiveRegion]",
    exportAs: "chartLiveRegion",
    template: "{{ text() }}",
})
export class ChartLiveRegion {
    /** the app's sentence for each announcement record (an empty string says nothing) */
    readonly format = input.required<AnnounceFormatter>();
    /** at most one announcement per this many milliseconds, the first and the last kept (300) */
    readonly throttleMs = input<number | undefined, unknown>(undefined, {
        transform: optionalNumber,
    });
    /** the live region's state */
    readonly state: Signal<ChartLiveRegionState>;
    /** @internal */
    protected readonly text = signal("");

    constructor() {
        const element = injectHost();
        const internal = injectChartInternal();
        this.state = computed(() => ({ text: this.text() }));
        effect((onCleanup) => {
            const { engine } = internal.current();
            const wait = this.throttleMs() ?? DEFAULT_THROTTLE;
            untracked(() => {
                let last = Number.NEGATIVE_INFINITY;
                let timer: ReturnType<typeof setTimeout> | undefined;
                const say = () => {
                    timer = undefined;
                    last = Date.now();
                    const announcement = engine.get("announcement");
                    if (!announcement) return;
                    const next = this.format()(announcement);
                    // the same sentence twice is said again: an assistive technology skips an
                    // unchanged region, so a repeat is a new string (a trailing no-break space
                    // toggles)
                    if (next) {
                        this.text.set(this.text() === next ? `${next} ` : next);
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
            });
        });
        bindAttributes(element, () => ({ "data-charts-part": "live-region" }));
        bindBaseAttributes(element, () => ({
            role: "status",
            "aria-live": "polite",
            "aria-atomic": "true",
        }));
    }
}
