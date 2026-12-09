import type { ExampleMeta } from "../meta-types";

export default {
    title: "Keyboard and screen reader",
    description:
        "One tab stop, three levels of focus (chart, series, point) walked with the arrows, Enter and Escape, a focus indicator at each, announcements in your own words, a summary written from the chart's data, the keys listed from the keymap and a sortable data table of every series.",
    category: "accessibility",
    order: 1,
    features: [
        "Chart.FocusIndicator",
        "Chart.LiveRegion",
        "Chart.DataTable",
        "Chart.DataTableSort",
        "useChartSummary",
        "AnnounceFormatter",
        'engine.get("keymap")',
        'model.get("focus")',
        "focus.* commands",
        "aria-describedby",
    ],
    docs: "/docs/guides/keyboard",
} satisfies ExampleMeta;
