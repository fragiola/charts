<script setup lang="ts">
import { Chart, type ChartDocument, type ChartTableSort } from "@fragiola/charts-vue";
import { ref } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { demo, STATION_IDS } from "../_kit/data";
import { format } from "../_kit/format";
import SortArrow from "./sort-arrow.vue";
import StationSeries from "./station-series.vue";
import { styles } from "./styles";

// The chart's data as a table, for whoever reads a table better than a line. `Chart.DataTable`
// joins the series on x: three stations that report on different weeks still make one table, a
// row per week and a column per station, with an empty cell where a station has no reading. It
// sorts by any column (rows with nothing in that column come last, both ways), renders only the
// rows in view and says the real size with `aria-rowcount`. The order is the app's state here
// (`v-model:sort`), so a button of its own can ask for the wettest weeks. The table is a native
// `table`; its caption, column names and cells are this file's.

const NAMES: Record<string, string> = {
    coast: "Coast",
    valley: "Valley",
    peak: "Peak",
};
const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "week", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "rain", dimension: "y", scale: "linear", nice: true },
    ],
    series: STATION_IDS.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "week",
        yAxisId: "rain",
    })),
};

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const BY_WEEK: ChartTableSort = { direction: "ascending" };
const WETTEST_ON_THE_COAST: ChartTableSort = {
    seriesId: "coast",
    direction: "descending",
};

const data = demo.stations();
const sort = ref<ChartTableSort>(BY_WEEK);
</script>

<template>
    <Chart.Root :document="DOCUMENT" :data="data" :insets="INSETS" :class="styles.root">
        <div data-testid="chart" :class="styles.frame">
            <Chart.Plot
                aria-label="Weekly rainfall at the Coast, Valley and Peak stations, January to June 2025"
                aria-roledescription="line chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="rain" :line-class="styles.gridline" />
                <Chart.Series>
                    <StationSeries />
                </Chart.Series>
                <Chart.Axis axis-id="week">
                    <Chart.AxisTicks v-slot="{ tick, axis }">
                        <Chart.AxisTick :tick="tick">
                            <line :y2="5" :class="styles.tickMark" />
                            <text :y="20" text-anchor="middle" :class="styles.tickLabel">
                                {{ format.tick(tick.value, axis.interval) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axis-id="rain">
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <text :x="-8" dy="0.32em" text-anchor="end" :class="styles.tickLabel">
                                {{ format.number(tick.value) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.FocusIndicator :r="7" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Legend role="group" aria-label="Stations" :class="styles.legend" v-slot="{ series }">
                <Chart.LegendItem :series-id="series.id" :class="styles.legendItem">
                    <span aria-hidden="true" :class="styles.swatch(series.id)" />
                    {{ nameOf(series.id) }}
                </Chart.LegendItem>
            </Chart.Legend>
        </div>
        <div :class="styles.bar">
            <Clickable.Button variant="outline" size="sm" @click="sort = WETTEST_ON_THE_COAST">
                Wettest weeks on the coast
            </Clickable.Button>
            <Clickable.Button variant="outline" size="sm" @click="sort = BY_WEEK">
                In date order
            </Clickable.Button>
        </div>
        <Chart.DataTable
            v-model:sort="sort"
            :series-ids="STATION_IDS"
            :row-height="28"
            caption="Rainfall per week at three stations, January to June 2025, in millimetres"
            data-testid="data-table"
            :class="styles.table"
        >
            <template #header>
                <Chart.DataTableHeader>
                    <Chart.DataTableSort :class="styles.sort">
                        Week of
                        <SortArrow />
                    </Chart.DataTableSort>
                </Chart.DataTableHeader>
                <Chart.DataTableHeader
                    v-for="id in STATION_IDS"
                    :key="id"
                    :series-id="id"
                    :class="styles.numericHeader"
                >
                    <Chart.DataTableSort :class="styles.sort">
                        {{ nameOf(id) }}
                        <SortArrow />
                    </Chart.DataTableSort>
                </Chart.DataTableHeader>
            </template>
            <!--
                A row is one week: its header, then each station's reading. A station with no
                point that week has no `index`; a lost reading is a point whose value is not a
                number. The two are told apart in words, not left as two kinds of blank.
            -->
            <template #default="{ row }">
                <th scope="row" :class="styles.rowHeader">{{ format.day(row.key) }}</th>
                <td v-for="cell in row.cells" :key="cell.seriesId" :class="styles.numericCell">
                    <span v-if="cell.index === undefined" :class="styles.missing">no report</span>
                    <span v-else-if="Number.isNaN(cell.value)" :class="styles.missing">lost</span>
                    <template v-else>{{ format.number(cell.value) }}</template>
                </td>
            </template>
        </Chart.DataTable>
    </Chart.Root>
</template>
