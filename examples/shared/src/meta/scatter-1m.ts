import type { ExampleMeta } from "../meta-types";

export default {
    title: "A million points on a canvas",
    description:
        "One million scatter points painted by density on the main thread, with zoom, pan, hover and the keyboard working as on a chart of twenty.",
    category: "data",
    order: 5,
    features: [
        "ChartCanvas",
        "token mode",
        "typed arrays",
        "density painting",
        "Chart.Layer",
        "Chart.LiveRegion",
    ],
    docs: "/docs/guides/large-data",
} satisfies ExampleMeta;
