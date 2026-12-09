import type { ExampleMeta } from "../meta-types";

export default {
    title: "Keyboard and screen reader",
    description:
        "One tab stop, arrow keys between points and series, a focus indicator, announcements in your own words, the keys listed from the keymap and a data table.",
    category: "accessibility",
    order: 1,
    features: [
        "Chart.FocusIndicator",
        "Chart.LiveRegion",
        "Chart.DataTable",
        "AnnounceFormatter",
        'engine.get("keymap")',
        "aria-describedby",
    ],
} satisfies ExampleMeta;
