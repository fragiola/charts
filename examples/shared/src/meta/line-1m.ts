import type { ExampleMeta } from "../meta-types";

export default {
    title: "A million points in SVG",
    description:
        "Two series of 500,000 values each, drawn as two SVG paths: the engine downsamples what is in view to what the pixels can show, zoom and pan run no layout, and the hover still finds the real point.",
    category: "data",
    order: 3,
    features: [
        "typed arrays",
        "min-max downsampling",
        "createChartData",
        "useChartView",
        "Chart.Line",
        "time scale",
    ],
    docs: "/docs/guides/large-data",
} satisfies ExampleMeta;
