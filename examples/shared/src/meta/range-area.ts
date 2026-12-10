import type { ExampleMeta } from "../meta-types";

export default {
    title: "Range area",
    description:
        "A band between two fields of each row: the area runs from its base (the lows) to its value (the highs), with both edges as lines and both values in the tooltip.",
    category: "basics",
    order: 11,
    features: ["rows", "area", "base", "edge", "Chart.Crosshair"],
    docs: "/docs/guides/series-types",
} satisfies ExampleMeta;
