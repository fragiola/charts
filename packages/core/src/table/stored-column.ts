import type { StoredSeries } from "../data/create-chart-data.ts";
import { seriesOrder } from "../navigation/series-order.ts";
import type { TableColumn } from "./join-series.ts";

/**
 * A stored series as a column of `joinSeries`, joined on its x values: as it is when its x is
 * ascending, through its x order (the permutation the keyboard walks, built once per stored
 * series) when it is not. `byIndex`: joined on its points' indexes instead (bars, which sit on
 * their categories by index).
 */
export function storedColumn(
    stored: StoredSeries,
    byIndex = false,
): TableColumn {
    if (byIndex) return { length: stored.length };
    return stored.sorted
        ? { keys: stored.x, length: stored.length }
        : {
              keys: stored.x,
              length: stored.length,
              indexAt: seriesOrder(stored).indexAt,
          };
}
