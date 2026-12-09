import type { ExampleMeta } from "../meta-types";

export default {
    title: "Zoom, pan and brush",
    description:
        "The wheel zooms and a drag pans or brushes; the brush has two handles that are sliders for the keyboard, and your own buttons zoom to it and reset through the model's commands.",
    category: "interaction",
    order: 2,
    features: [
        "Chart.Brush",
        "Chart.BrushHandle",
        "dragAction",
        "viewport.fit",
        "viewport.reset",
        "brush.clear",
        "batch",
        "useChartSelector",
    ],
    docs: "/docs/guides/zoom-pan-brush",
} satisfies ExampleMeta;
