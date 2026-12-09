import type { ExampleMeta } from "../meta-types";

export default {
    title: "Custom tooltip",
    description:
        "A tooltip for a whole month: every series at the pointer's place, sorted, with each one's share and a total, placed by the part above the pointer and kept inside the plot.",
    category: "styling",
    order: 3,
    features: [
        "Chart.Tooltip",
        'scope="axis"',
        "side",
        "offset",
        "data-side",
        "ChartTooltipState",
        "Chart.Crosshair",
        "band scale",
    ],
    docs: "/docs/guides/tooltips-and-crosshairs",
} satisfies ExampleMeta;
