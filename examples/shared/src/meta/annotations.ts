import type { ExampleMeta } from "../meta-types";

export default {
    title: "Annotations",
    description:
        "A target line, a forecast band and a note at a point of the series: document state the core places in pixels, labelled by the app's own SVG.",
    category: "basics",
    order: 22,
    features: [
        "annotations",
        "Chart.Annotations",
        "Chart.Annotation",
        "extent",
        "time scale",
    ],
    docs: "/docs/guides/annotations",
} satisfies ExampleMeta;
