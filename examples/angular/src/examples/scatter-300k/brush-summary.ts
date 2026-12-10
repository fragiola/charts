import { Component, computed, effect, input, signal } from "@angular/core";
import { injectChart, pointsInBrush } from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

interface Count {
    readonly seriesId: string;
    readonly points: number;
}

/**
 * What the brushed rectangle holds, counted when a brush gesture ends (its last commit is the
 * one that is not transient), and two things to do with it. The brush only marks a region: the
 * counting, the zoom and the words are the app's.
 */
@Component({
    selector: "app-brush-summary",
    imports: [Button],
    template: `
        <div [class]="styles.bar">
            <output data-testid="brushed" [class]="styles.brushed">{{ summary() }}</output>
            <button
                kitButton
                variant="outline"
                size="sm"
                [disabled]="counts() === null"
                (click)="zoomToRegion()"
            >Zoom to region</button>
            <button kitButton variant="outline" size="sm" (click)="reset()">Reset</button>
        </div>
    `,
})
export class BrushSummary {
    readonly nameOf = input.required<(seriesId: string) => string>();
    protected readonly styles = styles;
    protected readonly counts = signal<readonly Count[] | null>(null);
    private readonly chart = injectChart();

    protected readonly summary = computed(() => {
        const counts = this.counts();
        if (counts === null) return "Shift + drag to brush a region";
        const total = counts.reduce((sum, count) => sum + count.points, 0);
        const list = counts
            .map(
                (count) =>
                    `${this.nameOf()(count.seriesId)} ${format.number(count.points)}`,
            )
            .join(", ");
        return `${format.number(total)} points in the region${list ? `: ${list}` : ""}`;
    });

    constructor() {
        // the chart's model and data, followed if the root makes others
        effect((onCleanup) => {
            const { model, data } = this.chart;
            onCleanup(
                model.subscribe((event) => {
                    if (event.transient) return;
                    if (event.before.brush === event.after.brush) return;
                    if (!event.after.brush) {
                        this.counts.set(null);
                        return;
                    }
                    const bySeries = new Map<string, number>();
                    for (const point of pointsInBrush(event.after, data)) {
                        bySeries.set(
                            point.seriesId,
                            (bySeries.get(point.seriesId) ?? 0) + 1,
                        );
                    }
                    this.counts.set(
                        [...bySeries].map(([seriesId, points]) => ({
                            seriesId,
                            points,
                        })),
                    );
                }),
            );
        });
    }

    protected zoomToRegion() {
        this.chart.model.run("batch", {
            commands: [
                { command: "viewport.fit", payload: { to: "brush" } },
                { command: "brush.clear" },
            ],
        });
    }

    protected reset() {
        this.chart.model.run("batch", {
            commands: [
                { command: "brush.clear" },
                { command: "viewport.reset" },
            ],
        });
    }
}
