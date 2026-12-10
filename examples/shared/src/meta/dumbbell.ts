import type { ExampleMeta } from "../meta-types";

export default {
    title: "Dumbbell",
    description:
        "A horizontal rule from one value (the base) to another per category, with a head at each end: before and after, read top-down.",
    category: "basics",
    order: 15,
    features: ["rows", "rule", "base", "orientation"],
    docs: "/docs/guides/series-types",
} satisfies ExampleMeta;
