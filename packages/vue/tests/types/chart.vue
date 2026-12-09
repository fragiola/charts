<script setup lang="ts">
// Type fixtures (checked by `vue-tsc`, never run): `typedChart<Types>()` types every part's
// `series-id` and `axis-id`, the root's v-models and events and the slots' scopes in a template;
// the composables and the chart ref are typed by the registry. `@vue-expect-error` /
// `@ts-expect-error` mark what must not compile.
import { ref } from "vue";
import {
    type ChartDocument,
    type ChartState,
    type ChartTypes,
    type CommandEvent,
    createChartData,
    createChartModel,
    type PointRef,
    typedChart,
    useChartRef,
    useChartSelector,
} from "../../src/index.ts";

interface Types extends ChartTypes {
    seriesId: "revenue" | "cost";
    axisId: "time" | "amount";
}

const DOCUMENT: ChartDocument<Types> = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time" },
        { id: "amount", dimension: "y", scale: "linear" },
    ],
    series: [
        { id: "revenue", kind: "line", xAxisId: "time", yAxisId: "amount" },
    ],
};

const Chart = typedChart<Types>();
const data = createChartData<Types>();
const model = createChartModel<Types>(DOCUMENT);
const chart = useChartRef<Types>();
const zoomed = useChartSelector(
    (state: ChartState<Types>) => Object.keys(state.viewport).length > 0,
    { chart },
);
const flag: boolean | undefined = zoomed.value;
void flag;
const hidden = ref<("revenue" | "cost")[]>([]);
const selection = ref<readonly PointRef<Types>[]>([]);

function onSelection(
    next: readonly PointRef<Types>[],
    event: CommandEvent<Types>,
) {
    const id: "revenue" | "cost" | undefined = next[0]?.seriesId;
    void id;
    void event.command;
}
// @ts-expect-error a chart ref's chart is `value`, not `current`
void chart.current;
</script>

<template>
    <Chart.Root
        :model="model"
        :data="data"
        :chart-ref="chart"
        zoom-axis-id="time"
        :brush-axis-ids="['time', 'amount']"
        v-model:hidden-series="hidden"
        v-model:selection="selection"
        @selection-change="onSelection"
        @issues="(issues) => void issues.length"
    >
        <Chart.Plot aria-label="Revenue">
            <Chart.Gridlines axis-id="amount" />
            <Chart.Series v-slot="{ series }">
                <Chart.Line :series="series" />
                <Chart.Points :series="series" v-slot="{ point }">
                    <Chart.Point :point="point" />
                </Chart.Points>
            </Chart.Series>
            <Chart.Axis axis-id="time">
                <Chart.AxisLine />
                <Chart.AxisTicks v-slot="{ tick, axis }">
                    <Chart.AxisTick :tick="tick">
                        <Chart.AxisTickMark :length="4" />
                        <Chart.AxisTickLabel :lines="[String(tick.value)]" />
                    </Chart.AxisTick>
                    {{ axis.axisId }}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Crosshair scope="axis" v-slot="{ points }">
                <Chart.CrosshairLine axis-id="time" />
                <Chart.CrosshairMarker
                    v-for="point in points"
                    :key="point.seriesId"
                    :point="point"
                />
            </Chart.Crosshair>
            <Chart.Brush focusable :value-text="(state) => String(state.brushing)" />
            <Chart.BrushHandle edge="start" axis-id="time" />
            <Chart.FocusIndicator />
        </Chart.Plot>
        <Chart.Tooltip v-slot="{ target }">{{ target.seriesId }}</Chart.Tooltip>
        <Chart.Legend v-slot="{ series }">
            <Chart.LegendItem :series-id="series.id" v-slot="{ hidden: off }">
                {{ series.id }} {{ off }}
            </Chart.LegendItem>
        </Chart.Legend>
        <Chart.Empty>No data</Chart.Empty>
        <Chart.LiveRegion :format="(announcement) => announcement.kind" />
    </Chart.Root>
    <!-- @vue-expect-error not a series of the registry -->
    <Chart.LegendItem series-id="revenu" />
    <!-- @vue-expect-error not an axis of the registry -->
    <Chart.Axis axis-id="tme" />
    <!-- @vue-expect-error an edge is top, bottom, start or end -->
    <Chart.BrushHandle edge="middle" />
</template>
