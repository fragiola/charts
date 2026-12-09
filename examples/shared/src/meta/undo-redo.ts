import type { ExampleMeta } from "../meta-types";

export default {
    title: "Undo and redo",
    description:
        "A history of the viewport, the brush and the selection kept by app code from the model's commits: a whole gesture is one step, and going back is one batch of commands.",
    category: "model-api",
    order: 1,
    features: [
        "model.subscribe",
        "restoreCommands",
        "batch",
        "transient commits",
        "meta",
        "useChartRef",
    ],
    docs: "/docs/guides/undo-redo",
} satisfies ExampleMeta;
