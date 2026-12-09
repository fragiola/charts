import type { ExampleMeta } from "../meta-types";

export default {
    title: "Area",
    description:
        "An area from rows over month names: filled down to zero, smoothed with a monotone curve, the fill and its top edge as two paths.",
    category: "basics",
    order: 6,
    features: ["rows", "area", "curve", "band scale", "Chart.Crosshair"],
    docs: "/docs/guides/bars-and-stacking",
} satisfies ExampleMeta;
