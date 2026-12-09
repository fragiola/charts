import type { ExampleMeta } from "../meta-types";

export default {
    title: "Keyboard and screen reader",
    description:
        "One tab stop, three levels of focus (chart, series, point) walked with the arrows, Enter and Escape, a focus indicator at each, announcements in your own words, the keys listed from the keymap and a data table.",
    category: "accessibility",
    order: 1,
    features: [
        "Chart.FocusIndicator",
        "Chart.LiveRegion",
        "Chart.DataTable",
        "AnnounceFormatter",
        'engine.get("keymap")',
        'model.get("focus")',
        "focus.* commands",
        "aria-describedby",
    ],
} satisfies ExampleMeta;
