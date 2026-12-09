/** What every format takes: whose conventions, and which wall clock. */
export interface FormatOptions {
    /** a BCP 47 tag or a list of them; default: the runtime's locale */
    readonly locale?: string | readonly string[];
    /**
     * the zone dates are written in: an IANA name or `"UTC"` (the chart's: `get("time-zone")`);
     * default, and `"local"`: the runtime's zone
     */
    readonly timeZone?: string;
}

/** How a number is written: in full, shortened (`1.2K`), or as a share (`0.25` is `25%`). */
export type NumberNotation = "standard" | "compact" | "percent";
