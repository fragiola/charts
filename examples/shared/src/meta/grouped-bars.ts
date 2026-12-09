import type { ExampleMeta } from "../meta-types";

export default {
    title: "Grouped bars",
    description:
        "Three bar series from rows, side by side in each category of a band axis inferred from a string field, with a tooltip for the whole group.",
    category: "basics",
    order: 3,
    features: ["rows", "bar", "band scale", 'scope="axis"', "Chart.Legend"],
    docs: "/docs/guides/bars-and-stacking",
} satisfies ExampleMeta;
