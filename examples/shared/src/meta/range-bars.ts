import type { ExampleMeta } from "../meta-types";

export default {
    title: "Range bars",
    description:
        "Floating bars along a time axis: each task is a bar from its start date (the base) to its end date (the value), read top-down.",
    category: "basics",
    order: 12,
    features: ["rows", "bar", "base", "time scale", "orientation"],
    docs: "/docs/guides/series-types",
} satisfies ExampleMeta;
