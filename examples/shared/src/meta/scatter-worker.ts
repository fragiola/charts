import type { ExampleMeta } from "../meta-types";

export default {
    title: "Painted in a worker",
    description:
        "One million scatter points painted off the main thread: the canvas is handed to a worker of your own, and the page keeps the engine, the DOM layer and the keyboard.",
    category: "data",
    order: 6,
    features: [
        "ChartWorkerCanvas",
        "serveWorkerPainter",
        "OffscreenCanvas",
        "token mode",
        "Chart.Layer",
    ],
    docs: "/docs/guides/large-data",
} satisfies ExampleMeta;
