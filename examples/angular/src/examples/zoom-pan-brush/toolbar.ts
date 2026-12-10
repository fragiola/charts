import { Component, computed } from "@angular/core";
import {
    type ChartState,
    injectChart,
    injectChartSelector,
} from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

// stable selectors: each button follows only its slice of the state
const shownDays = (state: ChartState) => state.viewport.day;
const brushedDays = (state: ChartState) =>
    state.brush?.ranges.find((range) => range.axisId === "day")?.range;

const period = (range: readonly [number, number]) =>
    `${format.day(range[0])} to ${format.day(range[1])}`;

/**
 * Your own controls over the chart's model: they read the viewport and the brush, and run
 * commands. A button is enabled by what its command would do, so it cannot drift from it.
 */
@Component({
    selector: "app-toolbar",
    imports: [Button],
    host: { class: "contents" },
    template: `
        <button kitButton variant="outline" size="sm" [disabled]="!brushed()" (click)="zoomToBrush()">Zoom to brush</button>
        <button kitButton variant="outline" size="sm" [disabled]="!shown()" (click)="reset()">Reset zoom</button>
        <output data-testid="period" [class]="styles.period">{{ text() }}</output>
    `,
})
export class Toolbar {
    protected readonly styles = styles;
    private readonly chart = injectChart();
    protected readonly shown = injectChartSelector(shownDays);
    protected readonly brushed = injectChartSelector(brushedDays);
    protected readonly text = computed(() => {
        const brushed = this.brushed();
        const shown = this.shown();
        return brushed
            ? `Brushed: ${period(brushed)}`
            : shown
              ? `Showing ${period(shown)}`
              : "Showing all of 2025";
    });

    protected zoomToBrush() {
        // one step: every brushed axis is fitted, then the brush goes
        this.chart.model.run("batch", {
            commands: [
                { command: "viewport.fit", payload: { to: "brush" } },
                { command: "brush.clear" },
            ],
        });
    }

    protected reset() {
        this.chart.model.run("viewport.reset", {});
    }
}
