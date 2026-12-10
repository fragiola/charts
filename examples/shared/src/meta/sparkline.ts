import type { ExampleMeta } from "../meta-types";

export default {
    title: "Sparkline",
    description:
        "A small line in each row of a table: a chart with no axis part and no inset, named by its row and described by the row's own numbers through aria-describedby.",
    category: "basics",
    order: 21,
    features: ["rows", "line", "insets", "aria-describedby", "table"],
    docs: "/docs/guides/series-types#sparkline",
} satisfies ExampleMeta;
