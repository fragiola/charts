import type { ExampleMeta } from "../meta-types";

export default {
    title: "Streaming",
    description:
        "A live feed on the append path: a store that keeps its last 50,000 points, twenty more every 200 ms, a viewport that follows the newest point until you scroll back, and new data announced in your own words.",
    category: "data",
    order: 2,
    features: [
        "data.append",
        "maxLength",
        "viewport.follow",
        "axis-following",
        "Chart.LiveRegion",
        "data announcements",
    ],
    docs: "/docs/guides/time-series-and-streaming",
} satisfies ExampleMeta;
