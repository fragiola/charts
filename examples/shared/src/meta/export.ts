import type { ExampleMeta } from "../meta-types";

export default {
    title: "Export",
    description:
        "The annotated chart saved as SVG, as PNG and as CSV: the line from its canvas, the annotations and axes from the SVG layer, the data from the table's rows.",
    category: "data",
    order: 8,
    features: [
        "useChartExport",
        "exportSvg",
        "exportPng",
        "exportCsv",
        "ChartCanvas",
        "annotations",
    ],
    docs: "/docs/guides/export",
} satisfies ExampleMeta;
