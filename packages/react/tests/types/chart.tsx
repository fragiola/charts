// Type fixtures (compiled by `pnpm typecheck`, never run): with the app's `ChartTypes` registry
// a part's `seriesId` or `axisId`, a hook's argument and what the model, the engine and the
// children functions hand back are typed; a typo is a compile error.
import type * as React from "react";
import {
    Chart,
    type ChartDocument,
    type ChartTypes,
    createChartData,
    createChartModel,
    useChart,
    useChartAxis,
    useChartHover,
    useChartLegendItem,
    useChartSeries,
    useChartView,
} from "../../src/index.ts";

interface Types extends ChartTypes {
    seriesId: "revenue" | "cost";
    axisId: "time" | "amount";
}

/** Uses values, so fixtures do not trip noUnusedLocals. */
function use(..._values: unknown[]): void {}

const DOCUMENT: ChartDocument<Types> = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time" },
        { id: "amount", dimension: "y", scale: "linear" },
    ],
    series: [
        { id: "revenue", kind: "line", xAxisId: "time", yAxisId: "amount" },
    ],
};

const data = createChartData<Types>();
const model = createChartModel<Types>(DOCUMENT);

export function Typed(): React.ReactElement {
    return (
        <Chart.Root<Types>
            model={model}
            data={data}
            zoomAxisId="time"
            brushAxisIds={["time", "amount"]}
            dragAction="brush"
            touchAction="pan-y"
            initialSize={{ width: 600, height: 300 }}
            hiddenSeries={["cost"]}
            selection={[{ seriesId: "revenue", index: 1 }]}
            onSelectionChange={(selection, event) => {
                const id: "revenue" | "cost" | undefined =
                    selection[0]?.seriesId;
                use(id, event.after.series);
            }}
        >
            <Chart.Layer>
                <Chart.Gridlines<Types> axisId="amount" />
                <Chart.Axis<Types> axisId="time">
                    {(tick, axis) => {
                        const id: "time" | "amount" = axis.axisId;
                        use(tick, id);
                        return null;
                    }}
                </Chart.Axis>
                <Chart.Series<Types>>
                    {(series) => {
                        const id: "revenue" | "cost" = series.seriesId;
                        use(id);
                        return <Chart.Line />;
                    }}
                </Chart.Series>
                <Chart.Marks<Types> seriesId="cost" />
            </Chart.Layer>
            <Chart.LegendItem<Types> seriesId="revenue" />
            <Chart.DataTable<Types> seriesId="cost" rowHeight={20}>
                {(row) => {
                    const id: "revenue" | "cost" = row.seriesId;
                    use(id);
                    return null;
                }}
            </Chart.DataTable>
        </Chart.Root>
    );
}

export function Typos(): React.ReactElement {
    return (
        <Chart.Root<Types>
            document={DOCUMENT}
            data={data}
            // @ts-expect-error: a typo in an axis id
            zoomAxisId="tmie"
            // @ts-expect-error: a typo in an axis id
            brushAxisIds={["time", "amuont"]}
            // @ts-expect-error: a typo in a series id
            hiddenSeries={["costs"]}
        >
            {/* @ts-expect-error: a typo in an axis id */}
            <Chart.Gridlines<Types> axisId="amuont" />
            {/* @ts-expect-error: a typo in an axis id */}
            <Chart.Axis<Types> axisId="tiem" />
            {/* @ts-expect-error: a typo in a series id */}
            <Chart.LegendItem<Types> seriesId="revenu" />
            {/* @ts-expect-error: a typo in a series id */}
            <Chart.Marks<Types> seriesId="costs" />
            {/* @ts-expect-error: a typo in a series id */}
            <Chart.DataTable<Types> seriesId="costs" rowHeight={20}>
                {() => null}
            </Chart.DataTable>
        </Chart.Root>
    );
}

export function Hooks(): null {
    const chart = useChart<Types>();
    chart.model.run("series.toggle", { seriesId: "cost" });
    // @ts-expect-error: a typo in a series id
    chart.model.run("series.toggle", { seriesId: "costs" });
    // @ts-expect-error: a typo in a series id
    chart.data.get("revenu");
    const hover = useChartHover<Types>();
    if (hover?.target) chart.model.run("point.focus", hover.target);
    const view = useChartView<Types>();
    for (const series of view.series) {
        chart.model.run("series.hide", { seriesId: series.seriesId });
    }
    use(useChartAxis<Types>("time").state.axis?.axisId);
    // @ts-expect-error: a typo in an axis id
    useChartAxis<Types>("tmie");
    use(useChartLegendItem<Types>("revenue").state.seriesId);
    // @ts-expect-error: a typo in a series id
    useChartLegendItem<Types>("revenues");
    const id: "revenue" | "cost" = useChartSeries<Types>().state.seriesId;
    use(id);
    return null;
}

export function Untyped(): React.ReactElement {
    // without a registry every id is a string, as before
    return (
        <Chart.Root document={DOCUMENT} data={createChartData()}>
            <Chart.Axis axisId="anything" />
            <Chart.LegendItem seriesId="anything" />
        </Chart.Root>
    );
}
