// A chart as one SVG document: its layers in document order, each where it is on the page. An
// SVG layer (`Chart.Layer`, `Chart.Plot`) is cloned with its look written on every element (the
// computed presentation properties: a `var()` or a `light-dark()` token is resolved by the page
// first); a canvas layer becomes an `<image>` of its painter's snapshot. HTML parts (a tooltip, a
// legend, a data table) are not in it. Everything is read through the root's own document and
// window, never globals (AGENTS.md rule 3).

/** Something whose canvas' picture can be read now: a painter (`painter.snapshot()`). */
export interface SnapshotSource {
    snapshot(): Promise<ImageBitmap>;
}

/** A canvas of the chart and the painter that draws it. */
export interface ExportPainter {
    readonly canvas: Element;
    readonly painter: SnapshotSource;
}

export interface ExportSvgOptions {
    /**
     * The painters of the chart's canvases (an adapter's `useChartExport` collects them). A WebGL
     * canvas keeps no picture between frames and a worker's canvas is the worker's: only their
     * painter can read them. A canvas with no painter here is copied as it is (a 2D canvas).
     */
    readonly painters?: readonly ExportPainter[];
    /** a CSS colour painted under every layer; default none (transparent) */
    readonly background?: string;
}

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * The presentation properties written on every cloned element, as attributes of the values the
 * page computed: what a class, a token, an inline style or an inherited value gave it, so the
 * document looks the same with no stylesheet (its own `style` attribute is dropped: a `var()` in
 * it means nothing outside the page).
 */
const PROPERTIES = [
    "display",
    "visibility",
    "opacity",
    "fill",
    "fill-opacity",
    "fill-rule",
    "stroke",
    "stroke-width",
    "stroke-opacity",
    "stroke-dasharray",
    "stroke-dashoffset",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-miterlimit",
    "paint-order",
    "vector-effect",
    "shape-rendering",
    "font-family",
    "font-size",
    "font-style",
    "font-weight",
    "letter-spacing",
    "text-anchor",
    "dominant-baseline",
] as const;

/** HTML elements whose content is not a layer: an icon in a button, a sort mark in a table. */
const NOT_LAYERS = "a, button, label, select, textarea, summary, table";

/**
 * Whether an HTML element between `element` and `root` holds it as content, not as a layer: an
 * HTML part of the library (a legend, a tooltip, the data table: any `data-charts-part` but the
 * root's) or an interactive or labelling element of the app.
 */
function inHtmlPart(root: Element, element: Element): boolean {
    for (
        let parent = element.parentElement;
        parent && parent !== root;
        parent = parent.parentElement
    ) {
        if (parent.namespaceURI === SVG_NS) continue;
        const part = parent.getAttribute("data-charts-part");
        if ((part !== null && part !== "root") || parent.matches(NOT_LAYERS)) {
            return true;
        }
    }
    return false;
}

/** The chart's layers in document order: its outermost `svg` elements and its canvases. */
function layersOf(root: Element): Element[] {
    return [...root.querySelectorAll("svg, canvas")].filter((element) => {
        // an svg inside another layer is part of it
        const outer = element.parentElement?.closest("svg");
        if (outer && root.contains(outer)) return false;
        return !inHtmlPart(root, element);
    });
}

/** Writes each property of `source`'s computed style on `target`, down both trees. */
function inlineStyles(
    view: Window,
    source: Element,
    target: Element,
    properties: readonly string[],
): void {
    const style = view.getComputedStyle(source);
    target.removeAttribute("style");
    for (const property of properties) {
        const value = style.getPropertyValue(property);
        if (value) target.setAttribute(property, value);
    }
    // (paired before any is removed: the clone has the source's children, in order)
    const targets = [...target.children];
    [...source.children].forEach((from, i) => {
        const to = targets[i] as Element;
        // HTML in a layer (a `foreignObject`) is not exported
        if (to.namespaceURI !== SVG_NS || to.localName === "foreignObject") {
            to.remove();
        } else {
            inlineStyles(view, from, to, properties);
        }
    });
}

/** A bitmap as a PNG data URL, through a canvas of the root's document. */
function dataUrlOf(page: Document, bitmap: ImageBitmap): string {
    const surface = page.createElement("canvas");
    surface.width = bitmap.width;
    surface.height = bitmap.height;
    surface.getContext("2d")?.drawImage(bitmap, 0, 0);
    bitmap.close();
    return surface.toDataURL("image/png");
}

/**
 * The chart under `root` (the element of `Chart.Root`) as an SVG document's text, the size the
 * root has on the page. Asynchronous: the canvases are read through their painters' snapshots.
 *
 * ```ts
 * import { exportSvg } from "@fragiola/charts/export";
 *
 * const svg = await exportSvg(root, { painters: [{ canvas, painter }] });
 * ```
 */
export async function exportSvg(
    root: Element,
    options: ExportSvgOptions = {},
): Promise<string> {
    const page = root.ownerDocument;
    const view = page.defaultView;
    if (!view) throw new Error("The chart is not in a window");
    const box = root.getBoundingClientRect();
    const layers = layersOf(root).filter(
        (element) => element.getClientRects().length > 0,
    );
    // every snapshot is asked for in this task: a WebGL canvas is drawn and read at once
    const pictures = new Map<Element, Promise<ImageBitmap | undefined>>();
    for (const element of layers) {
        if (element.localName !== "canvas") continue;
        const painter = options.painters?.find(
            (entry) => entry.canvas === element,
        )?.painter;
        pictures.set(
            element,
            (painter
                ? painter.snapshot()
                : view.createImageBitmap(element as HTMLCanvasElement)
            ).catch(() => undefined),
        );
    }

    const out = page.createElementNS(SVG_NS, "svg");
    const width = String(box.width);
    const height = String(box.height);
    out.setAttribute("xmlns", SVG_NS);
    out.setAttribute("width", width);
    out.setAttribute("height", height);
    out.setAttribute("viewBox", `0 0 ${width} ${height}`);
    if (options.background) {
        const fill = page.createElementNS(SVG_NS, "rect");
        fill.setAttribute("width", width);
        fill.setAttribute("height", height);
        fill.setAttribute("fill", options.background);
        out.append(fill);
    }
    for (const element of layers) {
        const at = element.getBoundingClientRect();
        const place = {
            x: String(at.left - box.left),
            y: String(at.top - box.top),
            width: String(at.width),
            height: String(at.height),
        };
        if (element.localName === "canvas") {
            const bitmap = await pictures.get(element);
            if (!bitmap) continue;
            if (bitmap.width === 0 || bitmap.height === 0) {
                bitmap.close();
                continue;
            }
            const image = page.createElementNS(SVG_NS, "image");
            for (const [name, value] of Object.entries(place)) {
                image.setAttribute(name, value);
            }
            image.setAttribute("preserveAspectRatio", "none");
            image.setAttribute("href", dataUrlOf(page, bitmap));
            const opacity = view.getComputedStyle(element).opacity;
            if (opacity && opacity !== "1") {
                image.setAttribute("opacity", opacity);
            }
            out.append(image);
            continue;
        }
        const clone = element.cloneNode(true) as Element;
        inlineStyles(view, element, clone, PROPERTIES);
        for (const [name, value] of Object.entries(place)) {
            clone.setAttribute(name, value);
        }
        // the layer's own place is its x and y now, and it shows what overflows as the page does
        clone.setAttribute(
            "overflow",
            view.getComputedStyle(element).overflow || "hidden",
        );
        out.append(clone);
    }
    return new view.XMLSerializer().serializeToString(out);
}
