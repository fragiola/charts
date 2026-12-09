import type { ExampleMeta } from "../meta-types";

export default {
    title: "300,000 points on a canvas",
    description:
        "Three hundred thousand points painted by density, with a hover that finds any of them, and a rectangle brush whose points the app counts and zooms to.",
    category: "data",
    order: 4,
    features: [
        "ChartCanvas",
        "token mode",
        "brushAxisIds",
        "pointsInBrush",
        "viewport.fit",
        "spatial index",
    ],
    docs: "/docs/guides/large-data",
} satisfies ExampleMeta;
