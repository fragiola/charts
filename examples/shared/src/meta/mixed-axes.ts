import type { ExampleMeta } from "../meta-types";

export default {
    title: "Bars and a line on two axes",
    description:
        "A bar series and a line series sharing a band axis, each measured on its own value axis: the line names its y axis and the plot gets a second Chart.Axis.",
    category: "basics",
    order: 9,
    features: [
        "rows",
        "bar",
        "line",
        "yAxisId",
        "two value axes",
        'edge="end"',
        'scope="axis"',
    ],
    docs: "/docs/concepts/scales-and-defaults",
} satisfies ExampleMeta;
