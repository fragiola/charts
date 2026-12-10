import type { ExampleMeta } from "../meta-types";

export default {
    title: "Bars over time",
    description:
        "One bar per month on a time axis (barInterval): each bar spans its calendar month in the axis' zone, so February's is the narrowest; the hover and the keyboard follow the dates.",
    category: "basics",
    order: 24,
    features: ["document", "bar", "time scale", "barInterval", "timeZone"],
    docs: "/docs/guides/bars-and-stacking#bars-on-a-time-axis",
} satisfies ExampleMeta;
