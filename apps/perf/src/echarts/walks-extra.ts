// Q3 and Q5 baselines in ECharts 6 (canvas) beside the playground's line scenarios: three synced
// walks of 1 M points (`echarts.connect`), a live feed of 1 M points that grows by 100 points
// every 100 ms and keeps its window (the whole dataset set again: `appendData` does not take a
// dataset with sampling), and the 5 000-point walk of the hybrid alignment page.
// Configured from ECharts' documented options; nothing here is copied into packages/*.
import { randomWalk } from "charts-datasets";
import * as echarts from "echarts";
import { allFinished, chartFrame, galleryFrame } from "../kit/chart-frame.ts";
import { feed } from "../kit/feed.ts";
import { probe } from "../kit/probe.ts";
import { walks } from "../kit/walks.ts";

const lineOption = (
    series: readonly { x: Float64Array; y: Float64Array }[],
    xType: "time" | "value",
) => ({
    animation: false,
    grid: { left: 56, right: 16, top: 24, bottom: 28 },
    tooltip: { trigger: "axis", axisPointer: { type: "line" } },
    dataset: series.map((one) => ({
        dimensions: ["x", "y"],
        source: { x: one.x, y: one.y },
    })),
    xAxis: { type: xType, scale: true },
    yAxis: { type: "value", scale: true },
    dataZoom: [{ type: "inside", xAxisIndex: 0, filterMode: "none" }],
    series: series.map((_, index) => ({
        type: "line",
        datasetIndex: index,
        encode: { x: "x", y: "y" },
        sampling: "lttb",
        showSymbol: false,
        lineStyle: { width: 1.25, color: walks.colorOf(index) },
    })),
});

export function syncedEcharts(root: HTMLElement): void {
    const ids = ["0", "1", "2"];
    const containers = galleryFrame(root, "ECharts: three synced charts", ids, {
        width: 992,
        height: 220,
    });
    containers.forEach((container, index) => {
        container.dataset.testid = `chart-${index}`;
    });
    const data = walks.create(3);
    const finished = allFinished(3, () => probe.firstRender());
    const charts = data.map((series, index) => {
        const chart = echarts.init(
            containers[index] as HTMLElement,
            undefined,
            {
                renderer: "canvas",
            },
        );
        let first = true;
        chart.on("finished", () => {
            if (!first) return;
            first = false;
            finished();
        });
        chart.setOption(lineOption([series], "time"));
        return chart;
    });
    echarts.connect(charts);
}

export function liveFeedEcharts(root: HTMLElement): void {
    const container = chartFrame(root, "ECharts: live feed");
    const source = feed.create();
    let x = source.start.x;
    let y = source.start.y;
    const chart = echarts.init(container, undefined, { renderer: "canvas" });
    chart.on("finished", () => probe.firstRender());
    const option = lineOption([{ x, y }], "time");
    // `?view=tail`: the last 2 000 points in view (a share of the window, so it follows), the
    // rest filtered out, so the value axis and the sampling are the view's
    const zoom =
        feed.view() === "tail"
            ? {
                  start: 100 - (feed.tail / feed.window) * 100,
                  end: 100,
                  filterMode: "filter",
              }
            : {};
    chart.setOption({
        ...option,
        dataZoom: option.dataZoom.map((one) => ({ ...one, ...zoom })),
    });
    // every 100 ms: 100 points more, the oldest 100 dropped (the window stays 1 M)
    feed.run(() => {
        const more = source.next();
        const nextX = new Float64Array(feed.window);
        const nextY = new Float64Array(feed.window);
        nextX.set(x.subarray(feed.perTick));
        nextY.set(y.subarray(feed.perTick));
        nextX.set(more.x, feed.window - feed.perTick);
        nextY.set(more.y, feed.window - feed.perTick);
        x = nextX;
        y = nextY;
        chart.setOption({ dataset: [{ source: { x, y } }] });
    });
}

export function walk5kEcharts(root: HTMLElement): void {
    const container = chartFrame(root, "ECharts: 5 000-point walk");
    const [walk] = randomWalk({ points: 5000, series: 1, seed: 11 });
    if (!walk) return;
    const x = Float64Array.from(walk.x, (_, i) => i);
    const chart = echarts.init(container, undefined, { renderer: "canvas" });
    chart.on("finished", () => probe.firstRender());
    chart.setOption(lineOption([{ x, y: walk.y }], "value"));
}
