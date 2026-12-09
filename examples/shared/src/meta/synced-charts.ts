import type { ExampleMeta } from "../meta-types";

export default {
    title: "Synced charts",
    description:
        "Three charts of different widths and margins that share their zoom and their crosshair by value: each chart's commits and hover are re-run on the others, with no group object.",
    category: "interaction",
    order: 3,
    features: [
        "useChartRef",
        "model.subscribe",
        "viewport.zoom",
        'engine.get("hover-values")',
        "hover-at-value",
        "transient commits",
        "meta",
    ],
    docs: "/docs/guides/synced-charts",
} satisfies ExampleMeta;
