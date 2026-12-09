import type { ExampleMeta } from "../meta-types";

export default {
    title: "Typed ids",
    description:
        "The series and axis ids declared once and bound to the Chart namespace: a typo in a prop, a hook or a command does not compile, and three typos run on purpose show the run-time answer the types spare you.",
    category: "model-api",
    order: 4,
    features: [
        "typedChart",
        "ChartTypes",
        "ChartDocument<Types>",
        "createChartData<Types>",
        "useChart<Types>",
        "useChartLegendItem<Types>",
    ],
    docs: "/docs/concepts/typed-ids",
} satisfies ExampleMeta;
