import type { ExampleMeta } from "../meta-types";

export default {
    title: "Empty state",
    description:
        "A chart whose rows come and go: with none, Chart.Empty shows the app's message over the plot, and the same root draws the rows when they arrive.",
    category: "basics",
    order: 10,
    features: ["rows", "Chart.Empty", "bar"],
    docs: "/docs/api/empty",
} satisfies ExampleMeta;
