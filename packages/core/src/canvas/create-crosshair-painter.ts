// The crosshair on a canvas of its own (Issue #11, "cause A"): over a painted chart, a pointer
// move then changes one small canvas and no DOM node, so nothing is styled, laid out or
// re-rendered by a framework per move. The painter listens to the engine itself, draws in the
// listener (the same frame as the engine's hover), and clears only what it drew last. Its look is
// tokens on the canvas element, read on a theme change only, or the app's paint function.
// Everything accessible stays in the DOM layer: this canvas is decoration (`aria-hidden`).
import type { CommandResult } from "../commands/command-types.ts";
import type { ChartEngine } from "../engine/chart-engine.ts";
import type { Hover, PlotRect } from "../engine/engine-types.ts";
import { backingStore, type DeviceSize } from "../geometry/backing-store.ts";
import type { ChartTypes } from "../model/chart-types.ts";
import { type CanvasHost, canvasHostOf, snapshotOf } from "./canvas-host.ts";
import type { PainterCanvas } from "./create-canvas-painter.ts";
import { INHERITED_COLOR, TOKEN_NAMES } from "./read-chart-tokens.ts";
import { resolveLightDark } from "./resolve-light-dark.ts";

/** The crosshair's look on the canvas. */
export interface CrosshairTokens {
    /** `--charts-crosshair-color`, else `--charts-color`, else the canvas element's `color` */
    readonly color: string;
    /** `--charts-crosshair-width`: the lines' width in CSS pixels; default 1 */
    readonly lineWidth: number;
    /** `--charts-crosshair-dash`: dash lengths in CSS pixels (`"3 3"`); default: solid */
    readonly dash: readonly number[];
    /** `--charts-crosshair-marker-size`: the marker's diameter in CSS pixels; default 8 */
    readonly markerSize: number;
    /** `--charts-crosshair-marker-color`: the marker's ring; default: `color` */
    readonly markerColor: string;
    /** `--charts-crosshair-marker-width`: the ring's width in CSS pixels; default 2 */
    readonly markerWidth: number;
    /** `--charts-crosshair-marker-fill`: the marker's inside; default: none */
    readonly markerFill: string;
}

/** What the crosshair is drawn from: the hover, the plot and the look. */
export interface CrosshairPaintState {
    readonly hover: Hover;
    readonly plot: PlotRect;
    readonly tokens: CrosshairTokens;
    /** device pixels per CSS pixel */
    readonly pixelRatio: number;
}

/**
 * Draws the crosshair instead of the painter. The context is in CSS pixels, clipped to the plot,
 * and saved and restored around the call. The whole canvas is cleared before each call.
 *
 * (Token mode clips its lines to the plot and not its marker: the ring of a point on the plot's
 * edge is whole, as `Chart.CrosshairMarker`'s is in the DOM.)
 */
export type CrosshairPaintFunction = (
    context: CanvasRenderingContext2D,
    state: CrosshairPaintState,
) => void;

export interface CrosshairPainterOptions<T extends ChartTypes = ChartTypes> {
    readonly engine: ChartEngine<T>;
    readonly canvas: PainterCanvas;
    /** default: the canvas' window */
    readonly host?: CanvasHost;
    /**
     * the lines drawn through the hovered point (the pointer, with no point under it): the
     * vertical one (`"x"`, default), the horizontal one (`"y"`), `"both"` or `"none"`
     */
    readonly lines?: "x" | "y" | "both" | "none";
    /** a ring on the hovered point; default true */
    readonly marker?: boolean;
    /** paint function mode; default: token mode */
    readonly paint?: CrosshairPaintFunction;
}

/** What the painter did so far (a report, never a gate). */
export interface CrosshairPaintStats {
    /** the last paint, ms */
    readonly paintMs: number;
    /** paints so far: one per hover that changed what is drawn */
    readonly paints: number;
    readonly tokenReads: number;
}

export interface CrosshairPainterGetMap {
    tokens: CrosshairTokens;
    "paint-stats": CrosshairPaintStats;
}

/** Every `painter.run` action: paint now, or read the tokens again first. */
export interface CrosshairPainterActionMap {
    repaint: undefined;
    "refresh-tokens": undefined;
}

export type CrosshairPainterAction = keyof CrosshairPainterActionMap;

export interface CrosshairPainter {
    get<K extends keyof CrosshairPainterGetMap>(
        key: K,
    ): CrosshairPainterGetMap[K];
    run(action: CrosshairPainterAction): CommandResult<null>;
    /**
     * The canvas' picture as it is now, a change not drawn yet drawn first (for
     * `@fragiola/charts/export`); rejects when the host has no `createImageBitmap`.
     */
    snapshot(): Promise<ImageBitmap>;
    /** stops listening and clears the canvas */
    destroy(): void;
}

interface Box {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

function numberOr(value: string, fallback: number): number {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

/** Creates the crosshair painter of a chart. */
export function createCrosshairPainter<T extends ChartTypes = ChartTypes>(
    options: CrosshairPainterOptions<T>,
): CrosshairPainter {
    const { canvas } = options;
    const engine = options.engine as unknown as ChartEngine;
    const host = options.host ?? canvasHostOf(canvas);
    const lines = options.lines ?? "x";
    const marker = options.marker ?? true;
    const context = canvas.getContext("2d");
    let tokens: CrosshairTokens | undefined;
    let stats: CrosshairPaintStats = { paintMs: 0, paints: 0, tokenReads: 0 };
    /** what the last paint covered, in CSS pixels: all that the next one clears */
    let dirty: Box[] = [];
    /** what the last paint drew, as a key: an equal one draws nothing */
    let drawn = "";
    /** the canvas' size in device pixels, as the browser laid it out (where it tells) */
    let device: DeviceSize | undefined;

    const readTokens = (): CrosshairTokens => {
        const style = host.readStyle(canvas);
        const scheme = host.colorScheme?.(canvas) ?? "light";
        const read = (name: string) =>
            resolveLightDark(
                style.getPropertyValue(TOKEN_NAMES.chart(name)).trim(),
                scheme,
            );
        const color =
            read("crosshair-color") ||
            read("color") ||
            style.getPropertyValue("color").trim() ||
            INHERITED_COLOR;
        stats = { ...stats, tokenReads: stats.tokenReads + 1 };
        return Object.freeze({
            color,
            lineWidth: Math.max(0, numberOr(read("crosshair-width"), 1)),
            dash: Object.freeze(
                read("crosshair-dash")
                    .split(/[\s,]+/)
                    .map(Number.parseFloat)
                    .filter((length) => Number.isFinite(length) && length >= 0),
            ),
            markerSize: Math.max(0, numberOr(read("crosshair-marker-size"), 8)),
            markerColor: read("crosshair-marker-color") || color,
            markerWidth: Math.max(
                0,
                numberOr(read("crosshair-marker-width"), 2),
            ),
            markerFill: read("crosshair-marker-fill"),
        });
    };

    const paint = (force = false) => {
        if (!context) return;
        const view = engine.get("view");
        const hover = engine.get("hover");
        const pixelRatio = host.pixelRatio();
        const store = backingStore(view.width, view.height, pixelRatio, device);
        const resized =
            canvas.width !== store.width || canvas.height !== store.height;
        const { plot } = view;
        const x = hover?.target?.px ?? hover?.x ?? 0;
        const y = hover?.target?.py ?? hover?.y ?? 0;
        const key = hover
            ? `${x},${y},${hover.target ? 1 : 0},${plot.x},${plot.y},${plot.width},${plot.height}`
            : "";
        if (!force && !resized && key === drawn) return;
        // nothing to draw and nothing drawn: a hover that left an empty canvas costs nothing
        if (!force && !resized && key === "" && dirty.length === 0) {
            drawn = key;
            return;
        }
        const started = host.now();
        if (resized) {
            // sizing a canvas clears it
            canvas.width = store.width;
            canvas.height = store.height;
            dirty = [];
        }
        context.setTransform(store.scaleX, 0, 0, store.scaleY, 0, 0);
        for (const box of dirty) {
            context.clearRect(box.x, box.y, box.width, box.height);
        }
        dirty = [];
        drawn = key;
        if (hover && plot.width > 0 && plot.height > 0) {
            tokens ??= readTokens();
            const look = tokens;
            context.save();
            context.beginPath();
            context.rect(plot.x, plot.y, plot.width, plot.height);
            context.clip();
            if (options.paint) {
                options.paint(context, {
                    hover,
                    plot,
                    tokens: look,
                    pixelRatio,
                });
                dirty.push({
                    x: 0,
                    y: 0,
                    width: view.width,
                    height: view.height,
                });
            } else {
                // a line of an odd device width sits on the middle of the pixel its value is
                // in, one of an even width on the nearest pixel edge: whole pixels, no blur
                const crisp = (value: number, scale: number) => {
                    const device = Math.max(
                        1,
                        Math.round(look.lineWidth * scale),
                    );
                    return (
                        (device % 2 === 1
                            ? Math.floor(value * scale) + 0.5
                            : Math.round(value * scale)) / scale
                    );
                };
                const pad = look.lineWidth / 2 + 1;
                if (look.lineWidth > 0 && lines !== "none") {
                    context.strokeStyle = look.color;
                    context.lineWidth = look.lineWidth;
                    context.setLineDash(look.dash as number[]);
                    context.beginPath();
                    if (lines !== "y") {
                        const at = crisp(x, store.scaleX);
                        context.moveTo(at, plot.y);
                        context.lineTo(at, plot.y + plot.height);
                        dirty.push({
                            x: at - pad,
                            y: plot.y,
                            width: pad * 2,
                            height: plot.height,
                        });
                    }
                    if (lines !== "x") {
                        const at = crisp(y, store.scaleY);
                        context.moveTo(plot.x, at);
                        context.lineTo(plot.x + plot.width, at);
                        dirty.push({
                            x: plot.x,
                            y: at - pad,
                            width: plot.width,
                            height: pad * 2,
                        });
                    }
                    context.stroke();
                }
                // the marker is not clipped: a point on the plot's edge keeps its whole ring
                context.restore();
                context.save();
                if (marker && hover.target && look.markerSize > 0) {
                    const radius = look.markerSize / 2;
                    context.setLineDash([]);
                    context.beginPath();
                    context.arc(x, y, radius, 0, Math.PI * 2);
                    if (look.markerFill) {
                        context.fillStyle = look.markerFill;
                        context.fill();
                    }
                    if (look.markerWidth > 0) {
                        context.strokeStyle = look.markerColor;
                        context.lineWidth = look.markerWidth;
                        context.stroke();
                    }
                    const reach = radius + look.markerWidth / 2 + 1;
                    dirty.push({
                        x: x - reach,
                        y: y - reach,
                        width: reach * 2,
                        height: reach * 2,
                    });
                }
            }
            context.restore();
        }
        stats = {
            ...stats,
            paintMs: host.now() - started,
            paints: stats.paints + 1,
        };
    };

    // painted in the listener: the crosshair is on screen in the frame the engine hovered in
    const stopEngine = engine.subscribe((change) => {
        if (change === "hover" || change === "view") paint();
    });
    let frame: number | undefined;
    /** a change from the page (the theme, the pixel ratio): painted on the next frame */
    const schedule = () => {
        frame ??= host.requestFrame(() => {
            frame = undefined;
            paint(true);
        });
    };
    const stopRatio = host.observePixelRatio(schedule);
    const stopDevice = host.observeDeviceSize?.(canvas, (width, height) => {
        if (device?.width === width && device.height === height) return;
        device = { width, height };
        // (a new backing store is painted in the observer's turn, before the frame is drawn)
        paint();
    });
    const stopTheme = host.observeTheme(() => {
        tokens = undefined;
        schedule();
    });
    paint(true);

    return {
        get: ((key: keyof CrosshairPainterGetMap) => {
            switch (key) {
                case "tokens":
                    tokens ??= readTokens();
                    return tokens;
                case "paint-stats":
                    return stats;
                default:
                    return undefined;
            }
        }) as CrosshairPainter["get"],
        run: (action) => {
            if (action !== "repaint" && action !== "refresh-tokens") {
                return {
                    ok: false,
                    error: {
                        code: "unknown_command",
                        message: `No painter action "${action as string}"`,
                    },
                };
            }
            if (action === "refresh-tokens") tokens = undefined;
            paint(true);
            return { ok: true, value: null };
        },
        snapshot: () => {
            paint();
            return snapshotOf(host, canvas);
        },
        destroy: () => {
            stopEngine();
            stopRatio();
            stopDevice?.();
            stopTheme();
            if (frame !== undefined) host.cancelFrame(frame);
            frame = undefined;
            if (context) {
                context.setTransform(1, 0, 0, 1, 0, 0);
                context.clearRect(0, 0, canvas.width, canvas.height);
            }
            dirty = [];
            drawn = "";
        },
    };
}
