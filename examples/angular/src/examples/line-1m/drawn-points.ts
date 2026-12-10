import { Component, computed, input } from "@angular/core";
import { injectChartView } from "@fragiola/charts-angular";
import { format } from "../_kit/format";
import { styles } from "./styles";

/**
 * How many points the lines are drawn from now, out of how many the store holds: the view's
 * series are already downsampled, and `points` is their pixels (x and y, interleaved).
 */
@Component({
    selector: "app-drawn-points",
    template: `<output data-testid="drawn" [attr.data-drawn]="drawn()" [class]="styles.drawn">Drawing {{ format.number(drawn()) }} of {{ format.number(total()) }} points</output>`,
})
export class DrawnPoints {
    readonly total = input.required<number>();
    protected readonly styles = styles;
    protected readonly format = format;
    private readonly view = injectChartView();
    protected readonly drawn = computed(() =>
        this.view().series.reduce(
            (sum, series) => sum + series.points.length / 2,
            0,
        ),
    );
}
