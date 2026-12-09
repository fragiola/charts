// The streaming scenarios' data, the same as the playground's `live-feed`: a walk of 1 M points
// (seed 11), then 100 points more every 100 ms, a minute apart. Each page hands the new points
// to its library in that library's own way and records what the call cost (`__chartsFeed`).
import { randomWalk } from "charts-datasets";

declare global {
    interface Window {
        __chartsFeed?: { appendMs: number[]; ticks: number };
    }
}

const MINUTE = 60_000;
const query = new URLSearchParams(location.search);

export const feed = {
    /**
     * the points in the chart at the start, and kept in a sliding window where the library can
     * (`?points=100000` starts smaller, to see how a tick's cost follows the length)
     */
    window: Number(query.get("points")) || 1_000_000,
    perTick: 100,
    tickMs: 100,
    /** the points in view when the page is opened with `?view=tail` */
    tail: 2000,
    /** `tail` when the page's address asks for the zoomed, following view */
    view: (): "all" | "tail" => (query.get("view") === "tail" ? "tail" : "all"),
    create() {
        const [walk] = randomWalk({ points: feed.window, series: 1, seed: 11 });
        const start = walk as { x: Float64Array; y: Float64Array };
        let lastX = start.x[feed.window - 1] as number;
        let lastY = start.y[feed.window - 1] as number;
        let seed = 17;
        const step = () => {
            seed = (seed * 16807) % 2147483647;
            return (seed / 2147483647 - 0.5) * 2;
        };
        return {
            start,
            /** the next tick's points */
            next() {
                const x = new Float64Array(feed.perTick);
                const y = new Float64Array(feed.perTick);
                for (let i = 0; i < feed.perTick; i++) {
                    lastX += MINUTE;
                    lastY += step();
                    x[i] = lastX;
                    y[i] = lastY;
                }
                return { x, y };
            },
        };
    },
    /**
     * Runs `tick` every 100 ms and records its cost up to the end of the microtasks it queued
     * (uPlot commits there); what a library leaves to the next frame is in the trace's frames.
     */
    run(tick: () => void): void {
        const stats = { appendMs: [] as number[], ticks: 0 };
        window.__chartsFeed = stats;
        setInterval(() => {
            const started = performance.now();
            tick();
            queueMicrotask(() => {
                stats.appendMs.push(performance.now() - started);
                stats.ticks += 1;
            });
        }, feed.tickMs);
    },
};
