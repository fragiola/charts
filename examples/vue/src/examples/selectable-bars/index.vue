<script setup lang="ts">
import { Chart, type ChartDocument } from "@fragiola/charts-vue";
import { computed, ref } from "vue";
import { SegmentedControl } from "#/components/ui/segmented-control";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import SeriesBars from "./series-bars.vue";
import { styles } from "./styles";

// Bars on a band axis: the months are its categories, and the axis' `barMode` says whether the
// three series sit side by side or on top of each other. Click a bar to select it (Shift adds),
// click the background to clear; hover and selection reach the bars as `data-*` state.

type BarMode = "grouped" | "stacked";

const NAMES: Record<string, string> = {
    core: "Core",
    cloud: "Cloud",
    support: "Support",
};

function documentOf(
    months: readonly string[],
    barMode: BarMode,
): ChartDocument {
    return {
        version: 1,
        axes: [
            {
                id: "month",
                dimension: "x",
                scale: "band",
                categories: months,
                barMode,
            },
            { id: "revenue", dimension: "y", scale: "linear", nice: true },
        ],
        series: Object.keys(NAMES).map((id) => ({
            id,
            kind: "bar" as const,
            xAxisId: "month",
            yAxisId: "revenue",
        })),
    };
}

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const { data, months } = demo.revenue();
const mode = ref<BarMode>("stacked");
const document = computed(() => documentOf(months, mode.value));

const setMode = (value: unknown) => {
    if (value) mode.value = value as BarMode;
};
</script>

<template>
    <figure :class="styles.figure">
        <div :class="styles.header">
            <figcaption :class="styles.caption">
                Revenue by product line in 2025, thousands of dollars
            </figcaption>
            <SegmentedControl.Root aria-label="Bars" :model-value="mode" @update:model-value="setMode">
                <SegmentedControl.Item value="stacked">Stacked</SegmentedControl.Item>
                <SegmentedControl.Item value="grouped">Grouped</SegmentedControl.Item>
            </SegmentedControl.Root>
        </div>
        <!-- another document is another chart: the key also drops the selection with the mode -->
        <Chart.Root
            :key="mode"
            :document="document"
            :data="data"
            :insets="INSETS"
            data-testid="chart"
            :data-bar-mode="mode"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
                aria-roledescription="bar chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="revenue" :line-class="styles.gridline" />
                <Chart.Series>
                    <SeriesBars />
                </Chart.Series>
                <Chart.Axis axis-id="month">
                    <Chart.AxisLine :class="styles.axisLine" />
                    <!-- a band axis' tick value is its category's index -->
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <text :y="20" text-anchor="middle" :class="styles.tickLabel">
                                {{ format.month(tick.value) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axis-id="revenue">
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <text :x="-8" dy="0.32em" text-anchor="end" :class="styles.tickLabel">
                                {{ format.number(tick.value) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip
                data-testid="tooltip"
                align="end"
                :offset="12"
                :class="styles.tooltip"
                v-slot="{ target }"
            >
                <span :class="styles.tooltipSeries(target.seriesId)">{{ NAMES[target.seriesId] }}</span>
                <span :class="styles.tooltipValue">
                    {{ format.month(target.index) }}: ${{ format.number(target.y) }}k
                </span>
            </Chart.Tooltip>
            <Chart.Legend
                role="group"
                aria-label="Product lines"
                :class="styles.legend"
                v-slot="{ series }"
            >
                <Chart.LegendItem :series-id="series.id" :class="styles.legendItem">
                    <span aria-hidden="true" :class="styles.swatch(series.id)" />
                    {{ NAMES[series.id] }}
                </Chart.LegendItem>
            </Chart.Legend>
        </Chart.Root>
    </figure>
</template>
