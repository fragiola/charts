import type { ExampleMeta } from "../meta-types";

export default {
    title: "Typed ids from rows",
    description:
        "A chart made from rows has ids too: the series are named after their fields and the axes x and y. The registry is read from the spec and bound with typedChart, so parts, hooks, props and commands are checked.",
    category: "model-api",
    order: 5,
    features: [
        "typedChart",
        "rows",
        "SeriesSpec",
        "useChartLegendItem<Types>",
        "PointRef<Types>",
        "onSelectionChange",
    ],
    docs: "/docs/concepts/typed-ids",
} satisfies ExampleMeta;
