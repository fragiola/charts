import type { ExampleMeta } from "../meta-types";

export default {
    title: "Bubble",
    description:
        "A scatter whose third field sizes each point: its area follows the value, on a square-root scale between the series' radius bounds.",
    category: "basics",
    order: 17,
    features: ["rows", "scatter", "fields.size", "sizeRange"],
    docs: "/docs/guides/series-types#bubble",
} satisfies ExampleMeta;
