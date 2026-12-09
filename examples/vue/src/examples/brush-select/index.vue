<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { demo } from "../_kit/data";
import BrushSelection from "./brush-selection.vue";
import { styles } from "./styles";

// Brushing selects. A drag draws a rectangle over both axes (`drag-action="brush"` and
// `brush-axis-ids`), and the app turns what it holds into the selection: `pointsInBrush` lists the
// points inside, and `selection.set` makes them the selection, so the points carry
// `data-selected` and an undo stack or a URL writer sees an ordinary command. The brush itself
// only marks the region; the selection is the app's choice. Escape clears the brush and keeps
// the selection; the button clears both.

const series = [{ kind: "scatter", x: "height", y: "weight" }] as const;
const brushAxes = ["x", "y"];
const chartValues = chartFormat({ locale: "en" });

const rows = demo.measurements(160);
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            Height (cm) and weight (kg) of 160 people
        </figcaption>
        <Chart.Root
            :rows="rows"
            :series="series"
            :format="chartValues"
            drag-action="brush"
            :brush-axis-ids="brushAxes"
            data-testid="chart"
            :class="styles.root"
        >
            <!-- inside the root, where `useChart` finds the model -->
            <BrushSelection />
            <div :class="styles.frame">
                <Chart.Plot
                    aria-label="Weight against height for 160 people"
                    aria-roledescription="scatter plot"
                    :class="styles.plot"
                >
                    <Chart.Gridlines axis-id="x" :line-class="styles.gridline" />
                    <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                    <Chart.Series :class="styles.series" />
                    <Chart.Axis axis-id="x" :class="styles.axis" />
                    <Chart.Axis axis-id="y" :class="styles.axis" />
                    <Chart.Brush :class="styles.brush" />
                    <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
                </Chart.Plot>
            </div>
        </Chart.Root>
    </figure>
</template>
