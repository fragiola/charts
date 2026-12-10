// Type fixture (checked by svelte-check, never run): what must not compile with the registry
// bound by `typedChart<Types>()`, written as the props a template would give each part (a Svelte
// template carries no `@ts-expect-error`).
import type { ComponentProps } from "svelte";
import {
    type ChartTypes,
    type TypedChart,
    typedChart,
    useChartAxis,
    useChartLegendItem,
    useChartRef,
} from "../../src/index.js";

interface Types extends ChartTypes {
    seriesId: "revenue" | "cost";
    axisId: "time" | "amount";
}

const Chart = typedChart<Types>();
type Props<K extends keyof TypedChart<Types>> = ComponentProps<
    TypedChart<Types>[K]
>;

export const fine: [
    Props<"LegendItem">,
    Props<"Axis">,
    Props<"BrushHandle">,
    Props<"Root">,
] = [
    { seriesId: "revenue" },
    { axisId: "time" },
    { edge: "end" },
    { hiddenSeries: ["cost"], onviewportchange: (viewport) => void viewport },
];

export const wrong: [
    Props<"LegendItem">,
    Props<"Axis">,
    Props<"BrushHandle">,
    Props<"Gridlines">,
    Props<"Root">,
    Props<"Root">,
    Props<"DataTable">,
    Props<"DataTableHeader">,
] = [
    // @ts-expect-error not a series of the registry
    { seriesId: "revenu" },
    // @ts-expect-error not an axis of the registry
    { axisId: "tme" },
    // @ts-expect-error an edge is start or end
    { edge: "middle" },
    // @ts-expect-error not an axis of the registry
    { axisId: "amout" },
    // @ts-expect-error a hidden series is one of the registry
    { hiddenSeries: ["profit"] },
    // @ts-expect-error a callback is all lowercase, Svelte's way
    { onViewportChange: () => {} },
    // @ts-expect-error not a series of the registry
    { rowHeight: 20, seriesIds: ["profit"] },
    // @ts-expect-error not a series of the registry
    { seriesId: "profit" },
];

export function runes() {
    const chart = useChartRef<Types>();
    // @ts-expect-error a chart ref's chart is `current`, not Vue's `value`
    void chart.value;
    // the runes take the registry: the ids are checked
    useChartLegendItem<Types>("cost");
    // @ts-expect-error not a series of the registry
    useChartLegendItem<Types>("profit");
    useChartAxis<Types>(() => "amount");
    // @ts-expect-error not an axis of the registry
    useChartAxis<Types>("amont");
    return Chart;
}
