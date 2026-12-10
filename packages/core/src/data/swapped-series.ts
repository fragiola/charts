import type { StoredSeries } from "./create-chart-data.ts";

/** By stored series: its columns swapped. */
const swapped = new WeakMap<StoredSeries, StoredSeries>();
/** By a stored series' lineage: its swapped series' own lineage (what grows with it). */
const lineages = new WeakMap<object, object>();

/**
 * A stored series with its x and y swapped (no copy), so what reads a series along x reads it
 * along y: a horizontal rule's or line's order, a horizontal line's or area's downsampling. It
 * is sorted when the series is sorted along y (`sortedY`), and has a lineage of its own per
 * stored lineage, so an index kept by lineage grows with the series. Made once per stored series.
 */
export function swappedSeriesOf(stored: StoredSeries): StoredSeries {
    let made = swapped.get(stored);
    if (!made) {
        let lineage = lineages.get(stored.lineage);
        if (!lineage) {
            lineage = {};
            lineages.set(stored.lineage, lineage);
        }
        made = {
            ...stored,
            x: stored.y,
            y: stored.x,
            sorted: stored.sortedY === true,
            sortedY: stored.sorted,
            extent: stored.extent && {
                x: stored.extent.y,
                y: stored.extent.x,
            },
            lineage,
        };
        swapped.set(stored, made);
    }
    return made;
}
