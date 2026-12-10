<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { ref } from "vue";
import { demo } from "../_kit/data";
import OnlyButton from "./only-button.vue";
import { series } from "./plans";
import ShowAll from "./show-all.vue";
import { styles } from "./styles";
import ValueAtPointer from "./value-at-pointer.vue";

// A legend that does more than list. It sits beside the chart (a legend is a `div`: put it
// anywhere inside the root), each entry shows its series' value at the pointer's week
// (`useChartHoverPoints`), pointing at an entry brings its line forward, and "Only" leaves one
// series on screen with a single batch of commands. The toggle, its `aria-pressed` and
// `data-hidden` are the part's, and so are the swatch and the name inside it
// (`Chart.LegendMarker`, `Chart.LegendLabel`: the series' id); their look, the value and the extra
// buttons are the app's.

const numbers = chartFormat({ locale: "en" });
const insets = { top: 16, bottom: 44 };

const rows = demo.usersRows();
/** the entry under the pointer or with the focus: its line comes forward */
const active = ref<string | null>(null);
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            Active users per week by plan, first half of 2025
        </figcaption>
        <Chart.Root
            :rows="rows"
            :series="series"
            time-zone="UTC"
            :format="numbers"
            :insets="insets"
            data-testid="chart"
            :class="styles.root"
        >
            <div :class="styles.frame">
                <Chart.Plot
                    aria-label="Active users per week on the Free, Team and Business plans"
                    aria-roledescription="line chart"
                    :class="styles.plot"
                >
                    <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                    <Chart.Series v-slot="{ series: view }">
                        <!-- every line but the active entry's is dimmed -->
                        <g :class="styles.series(active !== null && active !== view.seriesId)">
                            <Chart.Line />
                        </g>
                    </Chart.Series>
                    <Chart.Axis axis-id="x" :class="styles.axis" />
                    <Chart.Axis axis-id="y" :class="styles.axis" />
                    <Chart.Crosshair scope="axis" :class="styles.crosshair" />
                    <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
                </Chart.Plot>
            </div>
            <div :class="styles.side">
                <Chart.Legend
                    role="group"
                    aria-label="Plans"
                    :class="styles.legend"
                    v-slot="{ series: one }"
                >
                    <div :class="styles.entry">
                        <Chart.LegendItem
                            :series-id="one.id"
                            :class="styles.item"
                            @pointerenter="active = one.id"
                            @pointerleave="active = null"
                            @focus="active = one.id"
                            @blur="active = null"
                        >
                            <Chart.LegendMarker :class="styles.swatch" />
                            <Chart.LegendLabel :class="styles.name" />
                            <ValueAtPointer :series-id="one.id" />
                        </Chart.LegendItem>
                        <OnlyButton :series-id="one.id" />
                    </div>
                </Chart.Legend>
                <ShowAll />
            </div>
        </Chart.Root>
    </figure>
</template>
