// What the painter parts of the opt-in entries share (`[chartCanvas]`, `[chartCrosshairCanvas]`,
// `[chartMarksCanvas]`, `[chartWebgl]`, `[chartMarksWebgl]`): the app's `canvas` over the whole root that a painter of the core draws
// on, made after the element is rendered, made again for another engine, and destroyed with the
// element. The painter draws on the engine's changes itself, never through an Angular render
// (packages/react's painter components, packages/vue's utils/painter-part.ts). The main entry
// imports no painter: each entry gives its own `create`.
import {
    afterRenderEffect,
    computed,
    effect,
    type Signal,
    signal,
    untracked,
} from "@angular/core";
import { injectChart } from "../inject/inject-chart.ts";
import type { ChartContextValue } from "../inject/internal.ts";
import { bindAttributes, dataAttributes } from "./bind-attributes.ts";
import { bindStructuralStyle } from "./bind-structural-style.ts";
import { injectExportRegistry, listPainter } from "./export-registry.ts";
import { injectHost } from "./host.ts";

/**
 * The structural style of a painted layer: over the whole root, taking no pointer input. Not an
 * app's API (`ɵPAINTED_LAYER`).
 */
export const PAINTED_LAYER = Object.freeze({
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
});

/** What a painter part is, besides its directive. */
export interface PainterPartOptions<P> {
    /** its `data-charts-part` */
    readonly part: string;
    /** makes the painter on the rendered canvas (the inputs read then are read on mount) */
    readonly create: (chart: ChartContextValue, canvas: HTMLCanvasElement) => P;
    /** what else makes another painter, besides another engine (read as a signal's dependency) */
    readonly deps?: () => unknown;
    /** an input the painter follows (a paint or style function), and what a new value does */
    readonly follow?: {
        readonly read: () => unknown;
        readonly run: (painter: P) => void;
    };
    /** its other `data-*` attributes, without the prefix (`{ mode: "tokens" }`) */
    readonly data?: () => Readonly<Record<string, string | undefined>>;
}

/**
 * Binds a painter part on its canvas: its `data-*`, `aria-hidden` and structural style, and a
 * painter of the core made after the canvas is rendered, made again for another engine (or another
 * `deps`), destroyed with the directive. Returns the painter now, `null` before and after. Call it
 * in a directive's constructor. Not an app's API: the opt-in entries' (`ɵbindPainterPart`).
 */
export function bindPainterPart<
    P extends { destroy(): void; snapshot(): Promise<ImageBitmap> },
>(options: PainterPartOptions<P>): Signal<P | null> {
    const element = injectHost<HTMLCanvasElement>();
    const chart = injectChart();
    const registry = injectExportRegistry();
    const painter = signal<P | null>(null);
    // what makes another painter: its value, not each read of what it reads
    const deps = options.deps ? computed(options.deps) : undefined;
    // after a render: the canvas is in its place in the document, with the app's class on it
    afterRenderEffect((onCleanup) => {
        const current: ChartContextValue = {
            model: chart.model,
            engine: chart.engine,
            data: chart.data,
        };
        deps?.();
        untracked(() => {
            const made = options.create(current, element);
            painter.set(made);
            const unlist = listPainter(registry, element, made);
            onCleanup(() => {
                unlist();
                made.destroy();
                if (untracked(painter) === made) painter.set(null);
            });
        });
    });
    const { follow } = options;
    if (follow) {
        // a new function draws at once; a stable one never repaints
        let seen = false;
        let last: unknown;
        effect(() => {
            const value = follow.read();
            if (seen && Object.is(value, last)) return;
            const first = !seen;
            seen = true;
            last = value;
            if (first) return;
            untracked(() => {
                const made = painter();
                if (made) follow.run(made);
            });
        });
    }
    bindAttributes(element, () => ({
        ...dataAttributes({ "charts-part": options.part, ...options.data?.() }),
        "aria-hidden": "true",
    }));
    bindStructuralStyle(element, () => PAINTED_LAYER);
    return painter.asReadonly();
}
