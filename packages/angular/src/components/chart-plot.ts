import {
    afterRenderEffect,
    Component,
    computed,
    type Signal,
    untracked,
} from "@angular/core";
import type { FocusLevel } from "@fragiola/charts";
import { chartGesture } from "../inject/inject-chart-gesture.ts";
import {
    CHART_PLOT_CLIP,
    engineValue,
    injectChartInternal,
    modelValue,
} from "../inject/internal.ts";
import {
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { bindStructuralStyle } from "../utils/bind-structural-style.ts";
import { clipId } from "../utils/clip-id.ts";
import { injectHost } from "../utils/host.ts";
import { PLOT_CLIP_TEMPLATE, plotClip } from "./plot-clip.ts";

/** The plot's state. */
export interface ChartPlotState {
    readonly zoomed: boolean;
    readonly panning: boolean;
    readonly brushing: boolean;
    readonly zooming: boolean;
    readonly hovering: boolean;
    /** the plot has the DOM focus */
    readonly focused: boolean;
    /** it has it from the keyboard (`:focus-visible`, or a key pressed after a click) */
    readonly focusVisible: boolean;
    /** how deep the keyboard's focus is inside the plot (`data-focus-level`) */
    readonly focusLevel: FocusLevel;
}

/**
 * `[chartPlot]`: the `svg` the chart draws in, over the whole root (the app's own `svg`). The
 * engine measures it and listens to its gestures and keys. It is the chart's one tab stop:
 * `tabindex="0"` and `role="group"` unless the app gives its own; its accessible name
 * (`aria-label`) and `aria-roledescription` are the app's text. The keyboard's focus among the
 * series and points is model state (`data-focus-level`), shown by `[chartFocusIndicator]` and said
 * by `[chartLiveRegion]`.
 */
@Component({
    selector: "[chartPlot]",
    exportAs: "chartPlot",
    providers: [{ provide: CHART_PLOT_CLIP, useFactory: clipId }],
    template: `${PLOT_CLIP_TEMPLATE}<ng-content />`,
})
export class ChartPlot {
    /** the plot's state */
    readonly state: Signal<ChartPlotState>;
    /** @internal */
    protected readonly clip = plotClip();

    constructor() {
        const element = injectHost<SVGSVGElement>();
        const internal = injectChartInternal();
        // the element is the engine's while it is there: attached again to another engine
        afterRenderEffect((onCleanup) => {
            const { engine } = internal.current();
            untracked(() => onCleanup(engine.adapter.attach(element)));
        });
        const zoomed = modelValue(
            internal,
            (state) => Object.keys(state.viewport).length > 0,
        );
        const hovering = engineValue(internal, ["hover"], (engine) =>
            engine.is("hovering"),
        );
        const focused = engineValue(internal, ["focus"], (engine) =>
            engine.is("focused"),
        );
        const focusVisible = engineValue(internal, ["focus"], (engine) =>
            engine.is("focus-visible"),
        );
        const focusLevel = modelValue(
            internal,
            (state): FocusLevel =>
                state.focusedPoint
                    ? "point"
                    : state.focusedSeriesId !== undefined
                      ? "series"
                      : "chart",
        );
        const gesture = chartGesture(internal);
        this.state = computed(() => ({
            zoomed: zoomed(),
            hovering: hovering(),
            focused: focused(),
            focusVisible: focusVisible(),
            focusLevel: focusLevel(),
            ...gesture(),
        }));
        bindAttributes(element, () => {
            const state = this.state();
            return dataAttributes({
                "charts-part": "plot",
                zoomed: state.zoomed,
                hovering: state.hovering,
                focused: state.focused,
                "focus-visible": state.focusVisible,
                "focus-level": state.focusLevel,
                panning: state.panning,
                brushing: state.brushing,
                zooming: state.zooming,
            });
        });
        bindBaseAttributes(element, () => ({ tabindex: "0", role: "group" }));
        bindStructuralStyle(element, () => ({
            position: "absolute",
            inset: "0",
            width: "100%",
            height: "100%",
            overflow: "hidden",
        }));
    }
}
