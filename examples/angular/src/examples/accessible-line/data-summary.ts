import { Component, computed, input } from "@angular/core";
import { injectChartSummary } from "@fragiola/charts-angular";
import { format } from "../_kit/format";
import { styles } from "./styles";

/**
 * The summary's facts, written from the chart's own data: `injectChartSummary()` gives counts,
 * kinds and extents, never a sentence. It follows the chart (hide a city in the legend and it
 * says one line), and the plot's `aria-describedby` points at it beside the paragraph above.
 */
@Component({
    selector: "app-data-summary",
    host: { class: "contents" },
    template: `<p [id]="id()" [class]="styles.summary">{{ text() }}</p>`,
})
export class DataSummary {
    readonly id = input.required<string>();
    protected readonly styles = styles;
    private readonly summary = injectChartSummary();
    protected readonly text = computed(() => {
        const { shown, points, axes } = this.summary();
        const extentOf = (axisId: string) =>
            axes.find((axis) => axis.axisId === axisId)?.extent;
        const days = extentOf("day");
        const degrees = extentOf("temperature");
        return [
            `${shown} ${shown === 1 ? "line" : "lines"}, ${format.number(points)} points`,
            days
                ? `, from ${format.day(days[0])} to ${format.day(days[1])}`
                : "",
            degrees
                ? `, between ${format.number(degrees[0])} and ${format.number(degrees[1])} degrees`
                : "",
            ".",
        ].join("");
    });
}
