<script setup lang="ts">
import { Chart, waterfallColumns } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { styles } from "./styles";

// A waterfall: the steps of a sum as floating bars. `waterfallColumns` turns the steps into each
// bar's end (`y`, the running total after the step) and start (`fields.base`, the total before
// it); a total column (`totals`) runs from zero to the sum so far. The rows carry both, and the
// series reads its start through `base`. A bar that ends below its start is a fall:
// `data-decreasing` styles it apart.

const steps = [
    { step: "Revenue", value: 420 },
    { step: "Cost of sales", value: -180 },
    { step: "Gross profit", value: 0 },
    { step: "Operating costs", value: -95 },
    { step: "Other income", value: 24 },
    { step: "Tax", value: -38 },
    { step: "Net profit", value: 0 },
];
const columns = waterfallColumns(
    steps.map((s) => s.value),
    { totals: [2, 6] },
);
const rows = steps.map((s, i) => ({
    step: s.step,
    end: columns.y[i] as number,
    start: columns.fields.base[i] as number,
}));
const series = [
    { kind: "bar", x: "step", y: "end", base: "start", id: "Profit" },
] as const;
const format = chartFormat({ locale: "en" });
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">From revenue to net profit, 2025, thousand €</figcaption>
        <Chart.Root :rows="rows" :series="series" :format="format" :class="styles.root">
            <Chart.Plot
                aria-label="Waterfall from revenue to net profit in 2025"
                aria-roledescription="waterfall chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Series :class="styles.series" />
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip data-testid="tooltip" :class="styles.tooltip" />
        </Chart.Root>
    </figure>
</template>
