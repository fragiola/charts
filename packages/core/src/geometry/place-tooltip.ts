/** The side of its anchor a tooltip opens on (physical: a chart's plot does not mirror them). */
export type TooltipSide = "top" | "right" | "bottom" | "left";

/** Where a tooltip sits along its side: its start, middle or end on the anchor. */
export type TooltipAlign = "start" | "center" | "end";

/** A rectangle in pixels. */
export interface TooltipBounds {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

export interface TooltipPlacementOptions {
    /**
     * the point the tooltip is for, in the pixels of `bounds`; `r`: its radius (a bubble's), the
     * gap then starts at its edge
     */
    readonly anchor: {
        readonly x: number;
        readonly y: number;
        readonly r?: number;
    };
    /** the tooltip's own size */
    readonly size: { readonly width: number; readonly height: number };
    /** where it must stay: the plot */
    readonly bounds: TooltipBounds;
    /** the side asked for (default `"right"`) */
    readonly side?: TooltipSide;
    /** default `"center"` */
    readonly align?: TooltipAlign;
    /** the gap between the anchor and the tooltip, in pixels (default 8) */
    readonly offset?: number;
}

/** Where a tooltip goes: its top-left corner, and the side it ended on. */
export interface TooltipPlacement {
    readonly x: number;
    readonly y: number;
    readonly side: TooltipSide;
    readonly align: TooltipAlign;
}

const OPPOSITE: { readonly [side in TooltipSide]: TooltipSide } = {
    top: "bottom",
    right: "left",
    bottom: "top",
    left: "right",
};

/**
 * Places a tooltip beside its anchor: on the side asked for, on the opposite side when it does
 * not fit there and fits better across, then moved along and across just enough to stay inside
 * the bounds (a tooltip larger than the bounds keeps its start edge in them). Pure: the adapter
 * measures the tooltip and writes the position.
 */
export function placeTooltip(
    options: TooltipPlacementOptions,
): TooltipPlacement {
    const { anchor, size, bounds } = options;
    const align = options.align ?? "center";
    const offset = (options.offset ?? 8) + (anchor.r ?? 0);
    const wanted = options.side ?? "right";
    const horizontal = (side: TooltipSide) =>
        side === "left" || side === "right";
    /** the room on a side of the anchor, less what the tooltip and the gap take */
    const slack = (side: TooltipSide): number => {
        switch (side) {
            case "right":
                return bounds.x + bounds.width - anchor.x - offset - size.width;
            case "left":
                return anchor.x - bounds.x - offset - size.width;
            case "bottom":
                return (
                    bounds.y + bounds.height - anchor.y - offset - size.height
                );
            case "top":
                return anchor.y - bounds.y - offset - size.height;
        }
    };
    const side =
        slack(wanted) < 0 && slack(OPPOSITE[wanted]) > slack(wanted)
            ? OPPOSITE[wanted]
            : wanted;
    /** along the cross direction: the tooltip's start, by its alignment on the anchor */
    const cross = (at: number, length: number) =>
        align === "start"
            ? at
            : align === "end"
              ? at - length
              : at - length / 2;
    let x: number;
    let y: number;
    if (horizontal(side)) {
        x =
            side === "right"
                ? anchor.x + offset
                : anchor.x - offset - size.width;
        y = cross(anchor.y, size.height);
    } else {
        y =
            side === "bottom"
                ? anchor.y + offset
                : anchor.y - offset - size.height;
        x = cross(anchor.x, size.width);
    }
    const clamp = (value: number, low: number, high: number) =>
        Math.max(low, Math.min(high, value));
    return {
        x: clamp(x, bounds.x, bounds.x + bounds.width - size.width),
        y: clamp(y, bounds.y, bounds.y + bounds.height - size.height),
        side,
        align,
    };
}
