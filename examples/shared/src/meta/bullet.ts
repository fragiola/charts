import type { ExampleMeta } from "../meta-types";

export default {
    title: "Bullet",
    description:
        "A bullet chart as a recipe: horizontal bars of each result, band annotations for the poor, fair and good ranges behind them, and a rule series for each target.",
    category: "basics",
    order: 23,
    features: ["rows", "bar", "rule", "annotations", "band scale"],
    docs: "/docs/guides/series-types",
} satisfies ExampleMeta;
