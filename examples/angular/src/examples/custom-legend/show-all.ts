import { Directive } from "@angular/core";
import { injectChart } from "@fragiola/charts-angular";
import { IDS } from "./plans";

// Shows every series again, as one step.

@Directive({
    selector: "button[appShowAll]",
    host: { "(click)": "showAll()" },
})
export class ShowAll {
    private readonly chart = injectChart();

    protected showAll() {
        this.chart.model.run("batch", {
            commands: IDS.map((seriesId) => ({
                command: "series.show" as const,
                payload: { seriesId },
            })),
        });
    }
}
