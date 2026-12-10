<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { styles } from "./styles";

// A bubble chart: a scatter series with a `size` field. Each point's area follows its size, on a
// square-root scale from zero to the largest size, mapped to the series' `sizeRange` (the
// smallest and the largest radius, in pixels). `Chart.Point` draws each bubble at its own radius,
// and the focus indicator circles a focused bubble at its radius; the tooltip writes the rating
// and the units sold.

const products = [
    { product: "Basic", price: 12, rating: 3.4, sold: 5200 },
    { product: "Lite", price: 19, rating: 3.9, sold: 3100 },
    { product: "Plus", price: 29, rating: 4.2, sold: 4100 },
    { product: "Pro", price: 49, rating: 4.5, sold: 1800 },
    { product: "Studio", price: 79, rating: 4.6, sold: 650 },
    { product: "Team", price: 99, rating: 4.1, sold: 900 },
    { product: "Max", price: 139, rating: 4.8, sold: 240 },
];
const series = [
    {
        kind: "scatter",
        x: "price",
        y: "rating",
        size: "sold",
        sizeRange: [4, 28],
        id: "Products",
    },
] as const;
const format = chartFormat({ locale: "en" });
/** room around the data: no bubble is cut by the plot's edge */
const axes = { x: { extent: [0, 160] }, y: { extent: [3, 5] } } as const;
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">Price ($), rating and units sold of seven plans</figcaption>
        <Chart.Root :rows="products" :series="series" :format="format" :axes="axes" :class="styles.root">
            <Chart.Plot
                aria-label="Rating against price for seven plans, sized by units sold"
                aria-roledescription="bubble chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="x" :line-class="styles.gridline" />
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Series :class="styles.series" />
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.FocusIndicator :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip data-testid="tooltip" :class="styles.tooltip" />
        </Chart.Root>
    </figure>
</template>
