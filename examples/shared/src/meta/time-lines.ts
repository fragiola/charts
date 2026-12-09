import type { ExampleMeta } from "../meta-types";

export default {
    title: "Lines over time",
    description:
        "Two series from rows with a Date field: a time axis with inferred ticks, a legend that hides a series, and a tooltip and a crosshair for every series at the pointer's day.",
    category: "basics",
    order: 2,
    features: [
        "rows",
        "time scale",
        "timeZone",
        'scope="axis"',
        "Chart.Legend",
        "Chart.Crosshair",
        "zoom and pan",
    ],
    docs: "/docs/guides/time-series-and-streaming",
} satisfies ExampleMeta;
