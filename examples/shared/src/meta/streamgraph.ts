import type { ExampleMeta } from "../meta-types";

export default {
    title: "Streamgraph",
    description:
        "Five area series piled on a baseline that moves (stackOffset wiggle), the largest in the middle (stackOrder inside-out), on a monotone curve over a time axis.",
    category: "basics",
    order: 18,
    features: [
        "rows",
        "area",
        "stack",
        "stackOffset",
        "stackOrder",
        "monotone",
    ],
    docs: "/docs/guides/series-types#streamgraph",
} satisfies ExampleMeta;
