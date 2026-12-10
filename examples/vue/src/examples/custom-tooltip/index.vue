<script setup lang="ts">
import {
    Chart,
    type ChartDocument,
    type HoverTarget,
} from "@fragiola/charts-vue";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// A tooltip of your own for a whole month. `scope="axis"` hands the tooltip's slot every series'
// point at the pointer's place (`points`), so it can sort them, add a total and draw each one's
// share; the crosshair takes the same scope, so the markers on the lines are the rows of the
// tooltip. The part places the tooltip (above the pointer here, flipping and staying inside the
// plot) and says where it ended in `data-side`. Its title, rows, swatches, names and values are
// the tooltip's parts (`Chart.TooltipTitle`, `Chart.TooltipItem`, ...) rendered as the table's own
// elements with `as`; the words, the order, the shares and the total are this file's.

const NAMES: Record<string, string> = {
    core: "Core",
    cloud: "Cloud",
    support: "Support",
};

function documentOf(months: readonly string[]): ChartDocument {
    return {
        version: 1,
        axes: [
            { id: "month", dimension: "x", scale: "band", categories: months },
            { id: "revenue", dimension: "y", scale: "linear", nice: true },
        ],
        series: Object.keys(NAMES).map((id) => ({
            id,
            kind: "line" as const,
            xAxisId: "month",
            yAxisId: "revenue",
        })),
    };
}

const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

const { data, months } = demo.revenue();
const document = documentOf(months);

/** The month's points from the largest down, and their total. */
const sorted = (points: readonly HoverTarget[]) =>
    [...points].sort((a, b) => b.y - a.y);
const totalOf = (points: readonly HoverTarget[]) =>
    points.reduce((sum, point) => sum + point.y, 0);
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            Revenue by product line in 2025, thousands of dollars
        </figcaption>
        <Chart.Root
            :document="document"
            :data="data"
            :insets="INSETS"
            data-testid="chart"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
                aria-roledescription="line chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="revenue" :line-class="styles.gridline" />
                <Chart.Series>
                    <Chart.Line>
                        <!-- the series' colour, from the part's state -->
                        <template #render="{ props, state }">
                            <path v-bind="props" :class="[styles.series(state), styles.line]" />
                        </template>
                    </Chart.Line>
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
                <!-- the same scope as the tooltip: a marker per row -->
                <Chart.Crosshair scope="axis" :class="styles.crosshair" />
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <!-- the month once, a row per series from the largest down, each with its share, then the total -->
            <Chart.Tooltip
                scope="axis"
                side="top"
                :offset="16"
                data-testid="tooltip"
                :class="styles.tooltip"
                v-slot="{ target, points }"
            >
                <Chart.TooltipTitle :class="styles.tooltipTitle">
                    {{ format.month(target.index) }} 2025
                </Chart.TooltipTitle>
                <table :class="styles.tooltipTable">
                    <tbody>
                        <!-- a row of the table, with the item's `data-series-id` and `data-target` (the series under the pointer) -->
                        <Chart.TooltipItem
                            v-for="point in sorted(points)"
                            :key="point.seriesId"
                            :point="point"
                            as="tr"
                            :class="styles.tooltipRow"
                        >
                            <Chart.TooltipLabel as="th" scope="row" :class="styles.tooltipName">
                                <Chart.TooltipMarker :class="styles.swatch(point.seriesId)" />
                                {{ NAMES[point.seriesId] }}
                            </Chart.TooltipLabel>
                            <Chart.TooltipValue as="td" :class="styles.tooltipValue">${{ format.number(point.y) }}k</Chart.TooltipValue>
                            <td :class="styles.tooltipShare">
                                {{ format.percent(point.y / totalOf(points)) }}
                            </td>
                        </Chart.TooltipItem>
                    </tbody>
                    <tfoot>
                        <tr :class="styles.tooltipTotal">
                            <th scope="row" :class="styles.tooltipName">Total</th>
                            <td :class="styles.tooltipValue">${{ format.number(totalOf(points)) }}k</td>
                            <td />
                        </tr>
                    </tfoot>
                </table>
            </Chart.Tooltip>
        </Chart.Root>
    </figure>
</template>
