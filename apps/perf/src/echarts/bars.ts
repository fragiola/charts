// Q6 baseline: the bars composition in ECharts 6 (canvas), on the playground's data (twelve
// months × three products, seed 7): grouped bars and stacked bars, hover by item.
// Configured from ECharts' documented options; nothing here is copied into packages/*.
import { categorySeries } from "charts-datasets";
import * as echarts from "echarts";
import { allFinished, chartFrame, galleryFrame } from "../kit/chart-frame.ts";
import { probe } from "../kit/probe.ts";

export function barsEcharts(root: HTMLElement): void {
    const ids = ["bars-grouped", "bars-stacked"];
    const containers = galleryFrame(root, "ECharts: bars composition", ids, {
        width: 992,
        height: 320,
    });
    // the playground's ids are the cards' own (`bars-grouped`), not `chart-<id>`
    containers.forEach((container, index) => {
        container.dataset.testid = ids[index];
    });
    const finished = allFinished(ids.length, () => probe.firstRender());
    const set = categorySeries({ categories: 12, series: 3, seed: 7 });
    ids.forEach((id, index) => {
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
        chart.setOption({
            animation: false,
            grid: { left: 48, right: 16, top: 32, bottom: 28 },
            legend: { top: 4, right: 16 },
            tooltip: { trigger: "item" },
            xAxis: { type: "category", data: set.categories },
            yAxis: { type: "value" },
            series: set.values.map((values, s) => ({
                type: "bar",
                name: `Product ${s + 1}`,
                data: Array.from(values),
                ...(id === "bars-stacked" ? { stack: "all" } : {}),
            })),
        });
    });
}

/**
 * Bars at volume (Epic #16, Issue #15): the playground's `bars-volume` set (`bars` categories ×
 * two grouped series, seed 7) with ECharts' documented settings for many bars (`large` mode) and
 * an inside data zoom on the category axis, so the wheel zooms and the drag pans as they do there.
 */
export function barsVolumeEcharts(root: HTMLElement): void {
    const asked = Number(new URLSearchParams(location.search).get("bars"));
    const bars = asked >= 1 ? Math.floor(asked) : 2000;
    const container = chartFrame(root, `ECharts: ${bars} × 2 bars`);
    const set = categorySeries({ categories: bars, series: 2, seed: 7 });
    const chart = echarts.init(container, undefined, { renderer: "canvas" });
    probe.echarts(chart);
    chart.setOption({
        animation: false,
        grid: { left: 16, right: 16, top: 16, bottom: 16 },
        tooltip: { trigger: "item" },
        xAxis: {
            type: "category",
            data: set.categories,
            axisLabel: { show: false },
            axisTick: { show: false },
        },
        yAxis: { type: "value", axisLabel: { show: false } },
        dataZoom: [{ type: "inside", xAxisIndex: 0 }],
        series: set.values.map((values, s) => ({
            type: "bar",
            name: `Series ${s + 1}`,
            data: Array.from(values),
            large: true,
        })),
    });
}
