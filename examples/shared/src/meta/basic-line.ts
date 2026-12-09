import type { ExampleMeta } from "../meta-types";

export default {
    title: "Basic line",
    description:
        "Two daily series in SVG with axes, gridlines, a crosshair, a tooltip and a legend: you assemble the parts and write every label yourself.",
    category: "basics",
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
