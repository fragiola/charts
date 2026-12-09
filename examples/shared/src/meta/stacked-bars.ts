import type { ExampleMeta } from "../meta-types";

export default {
    title: "Stacked and grouped bars",
    description:
        "Three series on a band axis, stacked or side by side, with hover and selection styled from the bars' own state attributes.",
    category: "basics",
    order: 2,
    features: [
        "Chart.Bars",
        "Chart.Bar",
        "band scale",
        "barMode",
        "data-hovered",
        "data-selected",
        "Chart.Legend",
    ],
} satisfies ExampleMeta;
