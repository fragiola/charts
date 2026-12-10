// A chart as a PNG image: its SVG export (`exportSvg`) drawn on a canvas of the root's document at
// a pixel ratio, read as a `Blob`. The app downloads or shares it: the library never does.
import { type ExportSvgOptions, exportSvg } from "./export-svg.ts";

export interface ExportPngOptions extends ExportSvgOptions {
    /** device pixels per CSS pixel of the image; default the window's `devicePixelRatio` */
    readonly pixelRatio?: number;
}

/**
 * The chart under `root` (the element of `Chart.Root`) as a PNG `Blob`, `pixelRatio` times the
 * size the root has on the page.
 *
 * ```ts
 * import { exportPng } from "@fragiola/charts/export";
 *
 * const png = await exportPng(root, { painters, pixelRatio: 2, background: "white" });
 * ```
 */
export async function exportPng(
    root: Element,
    options: ExportPngOptions = {},
): Promise<Blob> {
    const page = root.ownerDocument;
    const view = page.defaultView;
    if (!view) throw new Error("The chart is not in a window");
    const box = root.getBoundingClientRect();
    const ratio = options.pixelRatio ?? (view.devicePixelRatio || 1);
    const svg = await exportSvg(root, options);
    const image = page.createElement("img");
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();
    const surface = page.createElement("canvas");
    surface.width = Math.max(1, Math.round(box.width * ratio));
    surface.height = Math.max(1, Math.round(box.height * ratio));
    const context = surface.getContext("2d");
    if (!context) throw new Error("No 2D context to draw the image");
    context.drawImage(image, 0, 0, surface.width, surface.height);
    return new Promise((resolve, reject) =>
        surface.toBlob(
            (blob) =>
                blob ? resolve(blob) : reject(new Error("No PNG was made")),
            "image/png",
        ),
    );
}
