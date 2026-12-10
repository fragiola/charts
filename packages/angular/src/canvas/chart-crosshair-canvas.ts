import { Directive, input, type Signal, signal } from "@angular/core";
import {
    type CanvasHost,
    type CrosshairPainter,
    type CrosshairPaintFunction,
    createCrosshairPainter,
} from "@fragiola/charts/canvas";
import { ɵbindPainterPart as bindPainterPart } from "@fragiola/charts-angular";

/** The crosshair canvas has no state of its own: a pointer move never renders it again. */
export type ChartCrosshairCanvasState = Record<never, never>;

const NO_STATE: ChartCrosshairCanvasState = Object.freeze({});

/**
 * `[chartCrosshairCanvas]` (`@fragiola/charts-angular/canvas`): the crosshair on the app's
 * `canvas` over the whole root, drawn by the core's crosshair painter straight from the engine's
 * hover, with no Angular render and no DOM change per pointer move. For charts whose marks are
 * painted (`[chartCanvas]`, `[chartWebgl]`) and whose hover must cost nothing; `[chartCrosshair]`
 * is the SVG one, styled by CSS. Its look is tokens on this element (`--charts-crosshair-color`,
 * `-width`, `-dash`, `-marker-size`, `-marker-color`, `-marker-width`, `-marker-fill`) or
 * `paint`. It is decoration: the tooltip, the focus and everything a screen reader meets stay in
 * the DOM.
 */
@Directive({
    selector: "[chartCrosshairCanvas]",
    exportAs: "chartCrosshairCanvas",
})
export class ChartCrosshairCanvas {
    /**
     * the lines through the hovered point: the vertical one (`"x"`, default), the horizontal one
     * (`"y"`), `"both"` or `"none"`; read on mount
     */
    readonly lines = input<"x" | "y" | "both" | "none" | undefined>();
    /** a ring on the hovered point (default true; `marker="false"` none); read on mount */
    readonly marker = input<boolean | undefined, unknown>(undefined, {
        transform: (value: unknown) =>
            value === undefined || value === null
                ? undefined
                : value === "" || (value !== "false" && Boolean(value)),
    });
    /**
     * draws the crosshair instead of the tokens (`--charts-crosshair-*` on this element); a new
     * function repaints, a stable one never does
     */
    readonly paint = input<CrosshairPaintFunction | undefined>();
    /** frames, pixel ratio, theme and style; default: the canvas' window (read on mount) */
    readonly host = input<CanvasHost | undefined>();
    /** the painter (`get("paint-stats")`, `run("repaint")`), and null before and after */
    readonly painter: Signal<CrosshairPainter | null>;
    /** the crosshair canvas' state: none */
    readonly state: Signal<ChartCrosshairCanvasState> = signal(NO_STATE);

    constructor() {
        this.painter = bindPainterPart({
            part: "crosshair-canvas",
            create: ({ engine }, canvas) => {
                const lines = this.lines();
                const marker = this.marker();
                const host = this.host();
                return createCrosshairPainter({
                    engine,
                    canvas,
                    ...(lines ? { lines } : {}),
                    ...(marker !== undefined ? { marker } : {}),
                    ...(host ? { host } : {}),
                    // the function given now, whichever it is
                    ...(this.paint() !== undefined
                        ? {
                              paint: (context, state) =>
                                  this.paint()?.(context, state),
                          }
                        : {}),
                });
            },
            // tokens or a function: another painter
            deps: () => this.paint() !== undefined,
            follow: {
                read: () => this.paint(),
                run: (painter) => painter.run("repaint"),
            },
        });
    }
}
