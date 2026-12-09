import type { ExampleMeta } from "../meta-types";

export default {
    title: "Bars with a mode switch and selection",
    description:
        "Three series on a band axis, stacked or side by side, with hover and selection styled from the bars' own state attributes.",
    category: "interaction",
    order: 1,
    features: [
        "Chart.Bars",
        "Chart.Bar",
        "band scale",
        "barMode",
        "data-hovered",
        "data-selected",
        "Chart.Legend",
    ],
    docs: "/docs/guides/zoom-pan-brush",
} satisfies ExampleMeta;
