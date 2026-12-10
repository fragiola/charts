import type { ExampleMeta } from "../meta-types";

export default {
    title: "Bump",
    description:
        "Ranks over time from rankColumns, drawn as monotone lines with points on a reversed axis, rank 1 at the top; the tooltip writes each rank and the value it was ranked by.",
    category: "basics",
    order: 19,
    features: ["document", "line", "rankColumns", "fields.value", "reversed"],
    docs: "/docs/guides/series-types#bump",
} satisfies ExampleMeta;
