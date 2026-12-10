import type { ExampleMeta } from "../meta-types";

export default {
    title: "Horizontal area",
    description:
        "An area that runs along y and measures on x (orientation horizontal): the sea's temperature by depth, a monotone curve down a reversed depth axis, filled from zero degrees.",
    category: "basics",
    order: 20,
    features: ["rows", "area", "orientation", "reversed", "monotone"],
    docs: "/docs/guides/series-types#horizontal-lines-and-areas",
} satisfies ExampleMeta;
