import type { ExampleMeta } from "../meta-types";

export default {
    title: "Fully composed line",
    description:
        "Every part replaced: two daily series from a document and a data store, with the app's own ticks, crosshair, tooltip and legend items, and every label written by the app.",
    category: "composition",
    order: 1,
    features: [
        "Chart.Root",
        "Chart.Plot",
        "Chart.Series",
        "Chart.Line",
        "Chart.Axis",
        "Chart.Gridlines",
        "Chart.Crosshair",
        "Chart.Tooltip",
        "Chart.Legend",
        "Intl.DateTimeFormat",
    ],
    docs: "/docs/getting-started/first-chart",
} satisfies ExampleMeta;
