import type { ExampleMeta } from "../meta-types";

export default {
    title: "Basic line",
    description:
        "A line chart from an array of objects in a few lines of JSX: the scales, the axes, the ticks and their labels are inferred, and the look is the CSS beside it.",
    category: "basics",
    order: 1,
    features: [
        "Chart.Root",
        "rows",
        "series",
        "aspect",
        "chartFormat",
        "Chart.Series",
        "Chart.Axis",
        "Chart.Tooltip",
    ],
    docs: "/docs/getting-started/first-chart",
} satisfies ExampleMeta;
