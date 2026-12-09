import type { ExampleMeta } from "../meta-types";

export default {
    title: "Custom render",
    description:
        "One chart, five ways to make a part yours: ticks drawn as pills, a class that follows the part's state, the tooltip's element replaced with render, legend switches on a hook, and a readout fed by the hover.",
    category: "styling",
    order: 2,
    features: [
        "render",
        "className as a function",
        "children functions",
        "useChartLegendItem",
        "useChartHover",
        "Chart.AxisTick",
        "Chart.CrosshairLine",
    ],
    docs: "/docs/concepts/primitive-contract",
} satisfies ExampleMeta;
