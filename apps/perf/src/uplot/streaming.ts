// The streaming baseline in uPlot 1.6 (canvas): uPlot has no append, so each tick hands it the
// whole columns again with `setData`, its documented way to stream. The window stays 1 M points:
// the columns slide in place by the 100 new points. `?view=tail` keeps the last 2 000 in view.
// Configured from uPlot's documented options; nothing here is copied into packages/*.
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { chartFrame } from "../kit/chart-frame.ts";
import { feed } from "../kit/feed.ts";
import { probe } from "../kit/probe.ts";
import { walks } from "../kit/walks.ts";

export function streamingUplot(root: HTMLElement): void {
    const container = chartFrame(root, "uPlot: streaming");
    const view = feed.view();
    const source = feed.create();
    const x = Float64Array.from(source.start.x);
    const y = Float64Array.from(source.start.y);
    const last = feed.window - 1;
    const tail = () => ({
        min: x[last - feed.tail + 1] as number,
        max: x[last] as number,
    });
    const plot = new uPlot(
        {
            width: 992,
            height: 420,
            ms: 1,
            legend: { show: false },
            cursor: { drag: { x: false, y: false } },
            scales: { x: { time: true } },
            series: [
                {},
                {
                    stroke: walks.colorOf(0),
                    width: 1.25,
                    points: { show: false },
                },
            ],
        },
        [x, y],
        container,
    );
    if (view === "tail") plot.setScale("x", tail());
    probe.firstRender();
    feed.run(() => {
        const more = source.next();
        x.copyWithin(0, feed.perTick);
        y.copyWithin(0, feed.perTick);
        x.set(more.x, feed.window - feed.perTick);
        y.set(more.y, feed.window - feed.perTick);
        if (view === "tail") {
            plot.setData([x, y], false);
            plot.setScale("x", tail());
        } else {
            plot.setData([x, y]);
        }
    });
}
