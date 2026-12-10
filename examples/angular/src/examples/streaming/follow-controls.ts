import { Component } from "@angular/core";
import { injectChart, injectChartSelector } from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { styles } from "./styles";

const MINUTE_MS = 60_000;
/** the span "Last 6 hours" zooms to: six hours of one reading a minute */
const TAIL_MS = 360 * MINUTE_MS;

/**
 * Whether the time axis shows the feed's newest point as it grows, and two ways to it. Follow is
 * model state: `model.is("axis-following")` answers, `viewport.follow` asks for it, and a zoom
 * that ends at the newest point follows from then on.
 */
@Component({
    selector: "app-follow-controls",
    imports: [Button],
    host: { class: "contents" },
    template: `
        <button kitButton variant="outline" size="sm" (click)="zoomToTail()">Last 6 hours</button>
        <button kitButton variant="outline" size="sm" [disabled]="following()" (click)="goLive()">Go live</button>
        <span
            data-testid="follow"
            [attr.data-following]="following() ? '' : null"
            [class]="styles.follow"
        >{{ following() ? "Live" : "Scrolled back" }}</span>
    `,
})
export class FollowControls {
    protected readonly styles = styles;
    private readonly chart = injectChart();
    // read again on every commit of the model
    protected readonly following = injectChartSelector(() =>
        this.chart.model.is("axis-following", { axisId: "time" }),
    );

    protected zoomToTail() {
        const feed = this.chart.data.get("feed");
        const newest = feed?.x[feed.length - 1];
        if (newest === undefined) return;
        this.chart.model.run("viewport.zoom", {
            axisId: "time",
            domain: [newest - TAIL_MS, newest],
        });
    }

    protected goLive() {
        this.chart.model.run("viewport.follow", { axisId: "time" });
    }
}
