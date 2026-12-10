import { Component, input, signal } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { SortArrow } from "./sort-arrow";
import { styles } from "./styles";

/**
 * The same data as a table, for whoever reads a table better than a line. `[chartDataTable]`
 * joins the series on their day (a row per day, a column per city), sorts by any column,
 * renders only the rows in view and says the real size with `aria-rowcount`. The toggle, the
 * caption, the column names and every cell's text are the app's.
 */
@Component({
    selector: "app-data-table",
    imports: [CHART, Button, SortArrow],
    host: { class: "contents" },
    template: `
        <div [class]="styles.tableBar">
            <button
                kitButton
                variant="outline"
                size="sm"
                [attr.aria-expanded]="open()"
                (click)="open.set(!open())"
            >{{ open() ? "Hide data table" : "Show data table" }}</button>
        </div>
        @if (open()) {
            <div
                chartDataTable
                [seriesIds]="seriesIds()"
                [rowHeight]="28"
                caption="Daily mean temperature in Lisbon and Porto, every day of 2025"
                data-testid="data-table"
                [class]="styles.table"
            >
                <ng-template chartDataTableHeaderTemplate>
                    <th chartDataTableHeader>
                        <button chartDataTableSort [class]="styles.sort">Day<app-sort-arrow /></button>
                    </th>
                    @for (id of seriesIds(); track id) {
                        <th chartDataTableHeader [seriesId]="id" [class]="styles.numericHeader">
                            <button chartDataTableSort [class]="styles.sort">{{ seriesName()(id) }}<app-sort-arrow /></button>
                        </th>
                    }
                </ng-template>
                <!-- a row is one day: its header, then each city's value on that day -->
                <ng-template chartDataTableRowTemplate let-row>
                    <th scope="row" [class]="styles.rowHeader">{{ format.day(row.key) }}</th>
                    @for (cell of row.cells; track cell.seriesId) {
                        <td [class]="styles.numericCell">{{ cell.index === undefined ? "" : format.number(cell.value) + " °C" }}</td>
                    }
                </ng-template>
            </div>
        }
    `,
})
export class DataTable {
    readonly seriesIds = input.required<readonly string[]>();
    readonly seriesName = input.required<(seriesId: string) => string>();
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly open = signal(false);
}
