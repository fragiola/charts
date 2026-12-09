import type { ExampleMeta } from "../meta-types";

export default {
    title: "State in the URL",
    description:
        "The zoom, the hidden series and the selection written to the address and read back from it: restoreCommands turns a link into one validated batch, and a link the chart cannot follow is refused with a reason.",
    category: "model-api",
    order: 2,
    features: [
        "restoreCommands",
        "model.dispatch",
        "batch",
        "CommandError",
        "model.subscribe",
        "useChartRef",
    ],
    docs: "/docs/guides/persistence",
} satisfies ExampleMeta;
