import type { ExampleMeta } from "../meta-types";

export default {
    title: "Scatter with WebGL",
    description:
        "Three hundred thousand points uploaded to the GPU once and drawn with WebGL: a zoom or pan step uploads nothing, and the look is the same CSS custom properties the canvas reads.",
    category: "data",
    order: 7,
    features: [
        "ChartWebgl",
        "token mode",
        "typed arrays",
        "viewport as uniforms",
        "Chart.Layer",
    ],
    docs: "/docs/guides/large-data",
} satisfies ExampleMeta;
