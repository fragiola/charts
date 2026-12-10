import type { StoredSeries } from "../data/create-chart-data.ts";
import { alongOrder } from "../navigation/series-order.ts";
import type { TableColumn } from "./join-series.ts";

/**
 * A stored series as a column of `joinSeries`, joined on its x values: as it is when its x is
 * ascending, through its x order (the permutation the keyboard walks, built once per stored
 * series) when it is not. `byIndex`: joined on its points' indexes instead (bars, which sit on
 * their categories by index). `alongY`: joined on its y values (a horizontal rule, which stands on
 * its categories on y), through its y order.
 */
export function storedColumn(
    stored: StoredSeries,
    byIndex = false,
    alongY = false,
): TableColumn {
    if (byIndex) return { length: stored.length };
    if (alongY) {
        return {
            keys: stored.y,
            length: stored.length,
            indexAt: alongOrder(stored, true).indexAt,
        };
    }
    return stored.sorted
        ? { keys: stored.x, length: stored.length }
        : {
              keys: stored.x,
              length: stored.length,
              indexAt: alongOrder(stored, false).indexAt,
          };
}
