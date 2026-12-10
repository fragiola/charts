import { Component } from "@angular/core";
import {
    type CsvColumn,
    injectChartExport,
} from "@fragiola/charts-angular/export";
import { backgroundOf, download } from "../_kit/download";
import { styles } from "./styles";

// The three buttons: inside the root, where `injectChartExport` finds the chart. The exports
// return a string or a `Blob`; saving it is the app's (`_kit/download.ts`).

/** The CSV's headers: the app's words for its columns. */
const header = (column: CsvColumn) =>
    column.seriesId === undefined ? "Week" : column.seriesId;

@Component({
    selector: "div[appExportButtons]",
    host: { "[class]": "styles.toolbar" },
    template: `
        <button type="button" [class]="styles.button" (click)="saveSvg()">SVG</button>
        <button type="button" [class]="styles.button" (click)="savePng($event)">PNG</button>
        <button type="button" [class]="styles.button" (click)="saveCsv()">CSV</button>
    `,
})
export class ExportButtons {
    protected readonly styles = styles;
    private readonly exports = injectChartExport();

    protected async saveSvg(): Promise<void> {
        download(await this.exports.svg(), "visits.svg", "image/svg+xml");
    }

    protected async savePng(event: MouseEvent): Promise<void> {
        const background = backgroundOf(event.currentTarget as Element);
        const png = await this.exports.png({
            pixelRatio: 2,
            ...(background ? { background } : {}),
        });
        download(png, "visits.png");
    }

    protected saveCsv(): void {
        download(this.exports.csv({ header }), "visits.csv", "text/csv");
    }
}
