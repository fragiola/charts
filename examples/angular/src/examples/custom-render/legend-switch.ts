import { Component, input } from "@angular/core";
import { injectChartLegendItem } from "@fragiola/charts-angular";
import { NAMES } from "./names";
import { styles } from "./styles";

// A legend entry built on the injection function: your own button, with the part's props (and
// its click) bound on it, and its state.

@Component({
    selector: "button[appLegendSwitch]",
    host: { type: "button", "[class]": "styles.legendSwitch" },
    template: `
        <svg aria-hidden="true" viewBox="0 0 20 8" [class]="styles.swatch(seriesId())">
            <svg:line x1="1" x2="19" y1="4" y2="4" [class]="styles.swatchLine(seriesId())" />
        </svg>
        {{ names[seriesId()] }}
        <span [class]="styles.legendState">{{ item.state().hidden ? "off" : "on" }}</span>
    `,
})
export class LegendSwitch {
    readonly seriesId = input.required<string>({ alias: "appLegendSwitch" });
    protected readonly styles = styles;
    protected readonly names = NAMES;
    protected readonly item = injectChartLegendItem(() => this.seriesId());
}
