import type { ExampleMeta } from "../meta-types";

export default {
    title: "Brush to select",
    description:
        "A drag draws a rectangle over a scatter, and the app makes the points inside it the selection with pointsInBrush and selection.set; selected points are styled from data-selected.",
    category: "interaction",
    order: 4,
    features: [
        "dragAction",
        "brushAxisIds",
        "Chart.Brush",
        "pointsInBrush",
        "selection.set",
        "data-selected",
        "useChartSelector",
    ],
    docs: "/docs/guides/zoom-pan-brush",
} satisfies ExampleMeta;
