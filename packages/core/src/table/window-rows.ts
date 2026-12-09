// The rows of a virtualised table that are rendered for a scroll position: fixed row heights, so
// the window is a division, with no measuring. Browsers cap an element's height (about 17.8 M
// pixels in Firefox, 33.5 M in Chromium and WebKit): a table taller than `maxHeight` keeps that
// height and maps its scroll range onto all of its rows, so a table of any size scrolls from its
// first row to its last.

export interface RowWindowOptions {
    readonly rowCount: number;
    /** every row's height in pixels */
    readonly rowHeight: number;
    /** the scroller's `scrollTop` */
    readonly scrollTop: number;
    /** the scroller's visible height (the rows' part of it, or all of it: more rows is safe) */
    readonly viewHeight: number;
    /** rows rendered past each edge of the view */
    readonly overscan: number;
    /** the tallest the rows may be together, in pixels (default 15 000 000) */
    readonly maxHeight?: number;
}

/** The rendered rows, and the space kept before and after them. */
export interface RowWindow {
    /** the first rendered row */
    readonly start: number;
    /** one past the last rendered row */
    readonly end: number;
    /** the height of the space before the rendered rows, in pixels */
    readonly before: number;
    /** the height of the space after them */
    readonly after: number;
    /** the rows' whole height: `before`, the rendered rows and `after` */
    readonly height: number;
}

const MAX_HEIGHT = 15_000_000;

/** A share of a row too small to be a row in view: what floating point leaves past an edge. */
const EDGE = 1e-9;

/** The window of rows for a scroll position. */
export function windowRows(options: RowWindowOptions): RowWindow {
    const { rowCount, rowHeight, overscan } = options;
    const viewHeight = Math.max(0, options.viewHeight);
    const full = rowCount * rowHeight;
    const height = Math.min(full, options.maxHeight ?? MAX_HEIGHT);
    const range = Math.max(0, height - viewHeight);
    const scrollTop = Math.min(range, Math.max(0, options.scrollTop));
    // the row at the top of the view, with its fraction: one pixel is one pixel of rows while
    // the table fits, and a share of the rows left once it is capped
    const top =
        height === full || range === 0
            ? scrollTop / rowHeight
            : (scrollTop / range) *
              Math.max(0, rowCount - viewHeight / rowHeight);
    const first = Math.floor(top);
    // one past the last row the view reaches (a row that starts at its bottom edge is not in it)
    const last = Math.ceil(top + viewHeight / rowHeight - EDGE);
    const start = Math.max(0, Math.min(rowCount, first - overscan));
    const end = Math.max(start, Math.min(rowCount, last + overscan));
    const rendered = (end - start) * rowHeight;
    // the rendered rows sit where the view is: row `top` at `scrollTop`
    const before = Math.max(
        0,
        Math.min(height - rendered, scrollTop - (top - start) * rowHeight),
    );
    return {
        start,
        end,
        before,
        after: Math.max(0, height - rendered - before),
        height,
    };
}
