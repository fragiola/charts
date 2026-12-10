import type { ExampleMeta } from "../meta-types";

export default {
    title: "Waterfall",
    description:
        "Steps of a sum as floating bars from waterfallColumns: each from the running total before it to the total after it, the falls marked by data-decreasing, and totals from zero.",
    category: "basics",
    order: 13,
    features: ["rows", "bar", "base", "waterfallColumns", "data-decreasing"],
    docs: "/docs/guides/series-types",
} satisfies ExampleMeta;
