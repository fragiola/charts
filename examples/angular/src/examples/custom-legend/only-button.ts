import { Directive, input } from "@angular/core";
import { injectChart } from "@fragiola/charts-angular";
import { IDS } from "./plans";

// Shows one series and hides the others, as one step: a batch applies all of it or nothing.

@Directive({
    selector: "button[appOnlyButton]",
    host: { "(click)": "only()" },
})
export class OnlyButton {
    readonly seriesId = input.required<string>({ alias: "appOnlyButton" });
    private readonly chart = injectChart();

    protected only() {
        this.chart.model.run("batch", {
            commands: IDS.map((seriesId) => ({
                command:
                    seriesId === this.seriesId()
                        ? ("series.show" as const)
                        : ("series.hide" as const),
                payload: { seriesId },
            })),
        });
    }
}
