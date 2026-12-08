import type { Hover } from "@fragiola/charts";
import { useEngineValue } from "./internal.ts";

/** The pointer over the plot and the point under it (null when the pointer is elsewhere). */
export function useChartHover(): Hover | null {
    return useEngineValue(["hover"], (engine) => engine.get("hover"));
}
