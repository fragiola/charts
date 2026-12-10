// What the canvas painter needs from the page, injected like the engine's host
// (`engine/chart-host.ts`): frames, the device pixel ratio and its changes, the theme's changes and
// the computed style tokens are read from. By default all of it comes from the canvas' own window
// (`ownerDocument.defaultView`), never from globals (AGENTS.md rule 2); tests pass a fake one.
import { hostOf, type IdleBudget } from "../engine/chart-host.ts";
import type { Rgba } from "../marks/mark-style.ts";
import { normalizeColor } from "./normalize-color.ts";
import { type ColorScheme, colorSchemeOf } from "./resolve-light-dark.ts";

/** The part of a computed style the painter reads: custom properties. */
export interface TokenSource {
    getPropertyValue(name: string): string;
}

export interface CanvasHost {
    requestFrame(callback: (time: number) => void): number;
    cancelFrame(id: number): void;
    now(): number;
    /** the page's idle time, for the density pyramid (optional: frames stand in for it) */
    requestIdle?(callback: (budget: IdleBudget) => void): number;
    cancelIdle?(id: number): void;
    /** the device pixels per CSS pixel now */
    pixelRatio(): number;
    /** calls back when the device pixel ratio changes (a zoom, a move to another screen) */
    observePixelRatio(callback: () => void): () => void;
    /**
     * Calls back when the theme may have changed: an attribute of the root element (`data-theme`,
     * `class`, `style`), the `data-theme` or `class` of the canvas or of one of its ancestors
     * (the ones it has when observing starts), or one of the media features a theme follows
     * (`prefers-color-scheme`, `forced-colors`, `prefers-contrast`).
     */
    observeTheme(callback: () => void): () => void;
    /**
     * The canvas' size in device pixels, as the browser lays it out (`ResizeObserver`'s
     * `device-pixel-content-box`), now and on every change: at a fractional ratio the CSS size
     * times the ratio is not whole, and only the browser knows which way it rounded. Optional:
     * without it the painters round the CSS size times the ratio themselves.
     */
    observeDeviceSize?(
        element: Element,
        callback: (width: number, height: number) => void,
    ): () => void;
    /**
     * Any CSS colour a canvas takes, as RGBA (a colour it keeps in another space, such as oklch,
     * read back from a pixel); undefined: not a colour. Optional: without it only the colours a
     * context normalizes to RGB take the raster paths.
     */
    parseColor?(value: string): Rgba | undefined;
    /**
     * whether the page asks for reduced motion (`prefers-reduced-motion: reduce`): the exact frame
     * then replaces a gesture's sampled step at once instead of blending in (optional: blends)
     */
    reducedMotion?(): boolean;
    /** the element's computed style (read on a theme change only, never per frame) */
    readStyle(element: Element): TokenSource;
    /**
     * The colour scheme the element is drawn in (its computed `color-scheme`, and the page's
     * `prefers-color-scheme` where it allows both): the branch of a `light-dark()` token the
     * painters take. Optional: without it, the light one. Read on a theme change only.
     */
    colorScheme?(element: Element): ColorScheme;
    /**
     * A canvas off the page, for the painter's copy of its last exact frame (the zoom preview).
     * Without it the painter never previews.
     */
    createCanvas?(width: number, height: number): OffPageCanvas;
    /**
     * A copy of a canvas' picture as it is now (the window's `createImageBitmap`): what a
     * painter's `snapshot()` resolves to. Without it `snapshot()` rejects.
     */
    createImageBitmap?(source: ImageBitmapSource): Promise<ImageBitmap>;
}

/** A canvas the painter draws into off the page (an `HTMLCanvasElement` or an `OffscreenCanvas`). */
export interface OffPageCanvas {
    width: number;
    height: number;
    getContext(type: "2d"): CanvasDrawingContext | null;
}

/** The part of a 2D context the painter uses (an `HTMLCanvasElement`'s or an `OffscreenCanvas`'). */
export type CanvasDrawingContext =
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D;

/** The media features a theme may follow: a change of one is a theme change. */
const THEME_MEDIA = [
    "(prefers-color-scheme: dark)",
    "(forced-colors: active)",
    "(prefers-contrast: more)",
] as const;

/** The canvas host of an element's window. */
export function canvasHostOf(element: Element): CanvasHost {
    const view = element.ownerDocument.defaultView;
    if (!view) {
        throw new Error("The chart's canvas is not in a window");
    }
    const frames = hostOf(element);
    let normalizer: CanvasRenderingContext2D | null | undefined;
    return {
        requestFrame: frames.requestFrame,
        cancelFrame: frames.cancelFrame,
        now: frames.now,
        ...(frames.requestIdle && frames.cancelIdle
            ? { requestIdle: frames.requestIdle, cancelIdle: frames.cancelIdle }
            : {}),
        pixelRatio: () => view.devicePixelRatio || 1,
        observePixelRatio: (callback) => {
            // a media query on the current ratio fires once when it stops matching: re-armed on
            // every change
            let query: MediaQueryList | undefined;
            const arm = () => {
                query?.removeEventListener("change", onChange);
                query = view.matchMedia?.(
                    `(resolution: ${view.devicePixelRatio || 1}dppx)`,
                );
                query?.addEventListener("change", onChange);
            };
            const onChange = () => {
                arm();
                callback();
            };
            arm();
            return () => query?.removeEventListener("change", onChange);
        },
        observeTheme: (callback) => {
            const root = element.ownerDocument.documentElement;
            const observer = view.MutationObserver
                ? new view.MutationObserver(() => callback())
                : undefined;
            observer?.observe(root, {
                attributes: true,
                attributeFilter: ["data-theme", "class", "style"],
            });
            // a theme scoped to a part of the page: a class or `data-theme` on the canvas or
            // on one of its ancestors (through a shadow root to its host). Not their `style`:
            // a container that is dragged or resized writes it on every frame
            for (
                let node: Node | null = element;
                observer && node && node !== root;
                node =
                    node.parentNode ??
                    (node as Partial<ShadowRoot>).host ??
                    null
            ) {
                if (node.nodeType !== 1) continue;
                observer.observe(node, {
                    attributes: true,
                    attributeFilter: ["data-theme", "class"],
                });
            }
            const queries = THEME_MEDIA.map((media) =>
                view.matchMedia?.(media),
            );
            for (const query of queries) {
                query?.addEventListener("change", callback);
            }
            return () => {
                observer?.disconnect();
                for (const query of queries) {
                    query?.removeEventListener("change", callback);
                }
            };
        },
        observeDeviceSize: (target, callback) => {
            if (!view.ResizeObserver) return () => {};
            const observer = new view.ResizeObserver((entries) => {
                const size = entries.at(-1)?.devicePixelContentBoxSize?.[0];
                if (size) callback(size.inlineSize, size.blockSize);
            });
            try {
                observer.observe(target, { box: "device-pixel-content-box" });
            } catch {
                // a browser without the box: the painters round for themselves
            }
            return () => observer.disconnect();
        },
        parseColor: (value) => {
            if (normalizer === undefined) {
                normalizer = element.ownerDocument
                    .createElement("canvas")
                    .getContext("2d", { willReadFrequently: true });
            }
            return normalizer ? normalizeColor(normalizer, value) : undefined;
        },
        reducedMotion: () =>
            view.matchMedia?.("(prefers-reduced-motion: reduce)").matches ??
            false,
        readStyle: (target) => view.getComputedStyle(target),
        colorScheme: (target) =>
            colorSchemeOf(
                view.getComputedStyle(target).getPropertyValue("color-scheme"),
                () =>
                    view.matchMedia?.("(prefers-color-scheme: dark)").matches ??
                    false,
            ),
        createImageBitmap: (source) => view.createImageBitmap(source),
        createCanvas: (width, height) => {
            const surface = element.ownerDocument.createElement("canvas");
            surface.width = width;
            surface.height = height;
            return surface;
        },
    };
}

/**
 * A painter's `snapshot()`: its canvas' picture now, read through the host in the task that asks
 * (a WebGL canvas' drawing buffer is kept only until the task ends).
 */
export function snapshotOf(
    host: Pick<CanvasHost, "createImageBitmap">,
    canvas: Element,
): Promise<ImageBitmap> {
    return host.createImageBitmap
        ? host.createImageBitmap(canvas as unknown as ImageBitmapSource)
        : Promise.reject(
              new Error("The painter's host has no createImageBitmap"),
          );
}
