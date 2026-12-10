import { Directive } from "@angular/core";
import { injectChartLegendItem } from "@fragiola/charts-angular";
import type { Types } from "./chart";

/**
 * An injection function with the registry: its argument is checked. On the app's own button it
 * binds the series' `aria-pressed` and runs `series.toggle` for it on a click.
 */
@Directive({ selector: "button[appStoresSwitch]" })
export class StoresSwitch {
    readonly item = injectChartLegendItem<Types>("stores");
}
