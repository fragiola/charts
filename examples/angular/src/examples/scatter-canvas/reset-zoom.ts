import { Component } from "@angular/core";
import {
    type ChartState,
    injectChart,
    injectChartSelector,
} from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";

/**
 * Your own control over the chart's model: it reads the viewport (zoomed when an axis has a
 * range of its own) and runs a command. Rendered inside `[chartRoot]`, where `injectChart` finds
 * the model.
 */
@Component({
    selector: "app-reset-zoom",
    imports: [Button],
    template: `
        <button
            kitButton
            variant="outline"
            size="sm"
            [disabled]="!zoomed()"
            (click)="chart.model.run('viewport.reset', {})"
        >Reset zoom</button>
    `,
})
export class ResetZoom {
    protected readonly chart = injectChart();
    protected readonly zoomed = injectChartSelector(
        (state: ChartState) => Object.keys(state.viewport).length > 0,
    );
}
