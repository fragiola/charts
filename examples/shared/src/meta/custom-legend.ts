import type { ExampleMeta } from "../meta-types";

export default {
    title: "Custom legend",
    description:
        "A legend beside the chart that shows each series' value at the pointer, brings a line forward when its entry is pointed at, and leaves one series on screen with a batch of commands.",
    category: "styling",
    order: 4,
    features: [
        "Chart.Legend",
        "Chart.LegendItem",
        "useChartHoverPoints",
        "data-series-index",
        "data-hidden",
        "series.show",
        "series.hide",
        "batch",
    ],
    docs: "/docs/guides/legends",
} satisfies ExampleMeta;
