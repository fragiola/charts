import type { ExampleMeta } from "../meta-types";

export default {
    title: "Joined data table",
    description:
        "Three series sampled on different weeks as one native table: a row per week, a column per series, empty cells said in words, sortable by any column from its header or from your own buttons.",
    category: "accessibility",
    order: 3,
    features: [
        "Chart.DataTable",
        "Chart.DataTableHeader",
        "Chart.DataTableSort",
        "sort",
        "onSortChange",
        "aria-sort",
        "aria-rowcount",
        "Chart.Points",
    ],
    docs: "/docs/guides/data-table",
} satisfies ExampleMeta;
