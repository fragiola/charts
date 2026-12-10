/** The plans, one line series each: a series with no `id` takes its field's name. */
export const series = [
    { kind: "line", x: "week", y: "Free" },
    { kind: "line", x: "week", y: "Team" },
    { kind: "line", x: "week", y: "Business" },
] as const;

export const IDS = series.map((one) => one.y);
