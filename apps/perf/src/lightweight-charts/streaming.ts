// The streaming baseline in lightweight-charts 5 (canvas): the first 1 M points with `setData`,
// then each new point with `update()`, its incremental path. It has no way to drop the oldest
// points short of `setData`, so its series grows where the others keep a window; its time scale
// shifts with each new bar, so the points in view stay as many. All 1 M in view needs a bar
// spacing far under its default minimum, and its conflation (off by default) is turned on, as
// its documentation recommends for large data. `?view=tail` keeps the last 2 000 in view.
// Configured from its documented options; nothing here is copied into packages/*.
import { createChart, LineSeries, type UTCTimestamp } from "lightweight-charts";
import { chartFrame } from "../kit/chart-frame.ts";
import { feed } from "../kit/feed.ts";
import { probe } from "../kit/probe.ts";
import { walks } from "../kit/walks.ts";

const CONFLATE = new URLSearchParams(location.search).has("conflate");

const row = (x: number, y: number) => ({
    time: (x / 1000) as UTCTimestamp,
    value: y,
});

export function streamingLightweight(root: HTMLElement): void {
    const container = chartFrame(root, "lightweight-charts: streaming");
    const view = feed.view();
    const source = feed.create();
    const chart = createChart(container, {
        width: 992,
        height: 420,
        timeScale: {
            timeVisible: true,
            minBarSpacing: 0.0001,
            rightOffset: 0,
            shiftVisibleRangeOnNewBar: true,
            enableConflation: CONFLATE,
        },
    });
    const series = chart.addSeries(LineSeries, {
        color: walks.colorOf(0),
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
    });
    const rows = new Array<ReturnType<typeof row>>(feed.window);
    for (let i = 0; i < feed.window; i++) {
        rows[i] = row(source.start.x[i] as number, source.start.y[i] as number);
    }
    series.setData(rows);
    if (view === "tail") {
        chart.timeScale().setVisibleLogicalRange({
            from: feed.window - feed.tail,
            to: feed.window - 1,
        });
    } else {
        chart.timeScale().fitContent();
    }
    probe.firstRender();
    feed.run(() => {
        const more = source.next();
        for (let i = 0; i < feed.perTick; i++) {
            series.update(row(more.x[i] as number, more.y[i] as number));
        }
    });
}
