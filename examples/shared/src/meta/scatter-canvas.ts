import type { ExampleMeta } from "../meta-types";

export default {
    title: "Scatter on a canvas",
    description:
        "Twenty thousand points painted on a canvas and styled by CSS custom properties, under an SVG layer for the axes, the brush, the selection and the keyboard.",
    category: "data",
    order: 1,
    features: [
        "ChartCanvas",
        "token mode",
        "Chart.Layer",
        "Chart.Brush",
        "Chart.SelectedPoints",
        "useChart",
        "viewport.reset",
    ],
    docs: "/docs/concepts/renderers-and-layers",
} satisfies ExampleMeta;
