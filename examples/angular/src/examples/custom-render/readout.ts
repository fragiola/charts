import { Component } from "@angular/core";
import { injectChartHover } from "@fragiola/charts-angular";
import { format } from "../_kit/format";
import { NAMES } from "./names";
import { styles } from "./styles";

// A readout outside the plot, fed by the hover injection function: only it renders again as the
// pointer moves.

@Component({
    selector: "output[appReadout]",
    host: { "data-testid": "readout", "[class]": "styles.readout" },
    template: `@if (hover()?.target; as target) {{{ names[target.seriesId] }} on {{ format.day(target.x) }}: {{ format.number(target.y) }} MWh} @else {Hover the chart}`,
})
export class Readout {
    protected readonly styles = styles;
    protected readonly names = NAMES;
    protected readonly format = format;
    protected readonly hover = injectChartHover();
}
