/** A canvas' backing store for a CSS size: whole device pixels, and the scale from CSS pixels. */
export interface BackingStore {
    /** the canvas' `width` and `height` attributes, in device pixels */
    readonly width: number;
    readonly height: number;
    /** device pixels per CSS pixel on each axis (the ratio, corrected for the rounding) */
    readonly scaleX: number;
    readonly scaleY: number;
}

/** A canvas' size in device pixels, as the browser laid it out. */
export interface DeviceSize {
    readonly width: number;
    readonly height: number;
}

/**
 * The backing store of a canvas of `width` × `height` CSS pixels at `pixelRatio`. The store is
 * rounded to whole device pixels, and the scale is the store over the CSS size (not the ratio
 * itself), so a CSS pixel coordinate lands on the same device pixel as in the SVG drawn over it
 * (the alignment rule, docs/decisions.md).
 *
 * `device` is the canvas' own size in device pixels where the browser tells it (a
 * `ResizeObserver`'s `device-pixel-content-box`): at a fractional ratio the CSS size times the
 * ratio is not whole, and the browser's rounding depends on where the canvas sits, so the store
 * takes its size and the picture is never resampled. It is used only while it agrees with the CSS
 * size within a device pixel: one measured before a resize, or by a browser that reports it in
 * other units, is left out.
 */
export function backingStore(
    width: number,
    height: number,
    pixelRatio: number,
    device?: DeviceSize,
): BackingStore {
    const ratio = pixelRatio > 0 ? pixelRatio : 1;
    const measured =
        device !== undefined &&
        Math.abs(device.width - width * ratio) <= 1 &&
        Math.abs(device.height - height * ratio) <= 1;
    const deviceWidth = measured
        ? device.width
        : Math.max(0, Math.round(width * ratio));
    const deviceHeight = measured
        ? device.height
        : Math.max(0, Math.round(height * ratio));
    return {
        width: deviceWidth,
        height: deviceHeight,
        scaleX: width > 0 ? deviceWidth / width : ratio,
        scaleY: height > 0 ? deviceHeight / height : ratio,
    };
}
