import { Component, effect, untracked } from "@angular/core";
import {
    type ChartState,
    injectChart,
    injectChartSelector,
    pointsInBrush,
} from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

const brushOf = (state: ChartState) => state.brush;
const selectedCount = (state: ChartState) => state.selection.length;

/** Selects the brushed points while there is a brush, and says how many are selected. */
@Component({
    selector: "app-brush-selection",
    imports: [Button],
    template: `
        <div [class]="styles.bar">
            <output data-testid="selected" [class]="styles.count">{{ count() === 0 ? "Drag over the points to select them" : format.number(count()) + " people selected" }}</output>
            <button
                kitButton
                variant="outline"
                size="sm"
                [disabled]="count() === 0 && !brush()"
                (click)="clear()"
            >Clear the selection</button>
        </div>
    `,
})
export class BrushSelection {
    protected readonly styles = styles;
    protected readonly format = format;
    private readonly chart = injectChart();
    protected readonly brush = injectChartSelector(brushOf);
    protected readonly count = injectChartSelector(selectedCount);

    constructor() {
        // after the change, never inside a model listener: one `selection.set` per brush change
        effect(() => {
            const brush = this.brush();
            if (!brush) return;
            untracked(() => {
                const { model, data } = this.chart;
                model.run("selection.set", {
                    points: pointsInBrush(
                        model.get("chart-state"),
                        data,
                        brush,
                    ),
                });
            });
        });
    }

    protected clear() {
        this.chart.model.run("batch", {
            commands: [
                { command: "brush.clear" },
                { command: "selection.clear" },
            ],
        });
    }
}
