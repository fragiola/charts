import type { ExampleMeta } from "../meta-types";

export default {
    title: "Stacked area",
    description:
        "Three area series piled over a time axis, with compact number labels and a legend in the stack's order.",
    category: "basics",
    order: 7,
    features: [
        "rows",
        "area",
        "stack",
        "time scale",
        "notation",
        'scope="axis"',
    ],
    docs: "/docs/guides/bars-and-stacking",
} satisfies ExampleMeta;
