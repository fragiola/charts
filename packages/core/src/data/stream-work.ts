// The append path's work, counted where it loops: how many values it read from and wrote to
// typed arrays (the store's columns, the extent window, the block index, the x order, the hit
// index). A test seam: tests prove an append costs in proportion to what was appended, not to
// the series (docs/decisions.md). A report, never a gate.

/** Values read and written by the append path since the counters were last set to zero. */
export const streamWork = { read: 0, written: 0 };
