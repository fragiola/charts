// Type fixtures (compiled by `pnpm typecheck`, never run): with the app's `ChartTypes` registry
// a part's `seriesId` or `axisId`, a hook's argument and what the model, the engine and the
// children functions hand back are typed; a typo is a compile error.
import type * as React from "react";
import {
    Chart,
    type ChartDocument,
    type ChartState,
    type ChartTypes,
    createChartData,
    createChartModel,
    type KeymapEntry,
    typedChart,
    useChart,
    useChartAxis,
    useChartBrush,
    useChartHover,
    useChartHoverPoints,
    useChartLegendItem,
    useChartRef,
    useChartSelector,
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
            navigation={{ wrap: true, remember: true }}
            onFocusChange={(focus, event) => {
                const id: "revenue" | "cost" | undefined =
                    focus.level === "chart" ? undefined : focus.seriesId;
                const index: number | undefined =
                    focus.level === "point" ? focus.index : undefined;
                use(id, index, event.command);
            }}
            keymap={(defaults, direction) => {
                const rtl: boolean = direction === "rtl";
                use(rtl);
                return [
                    ...defaults.filter((entry) => entry.action !== "help"),
                    {
                        key: "h",
                        action: "command",
                        command: {
                            command: "series.hide",
                            payload: { seriesId: "cost" },
                        },
                    },
                ];
            }}
        >
            <Chart.Layer>
                <Chart.Gridlines<Types> axisId="amount" />
                <Chart.Axis<Types> axisId="time">
                    <Chart.AxisTicks<Types>>
                        {(tick, axis) => {
                            const id: "time" | "amount" = axis.axisId;
                            use(tick, id);
                            return null;
                        }}
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Series<Types>>
                    {(series) => {
                        const id: "revenue" | "cost" = series.seriesId;
                        use(id);
                        return <Chart.Line />;
                    }}
                </Chart.Series>
                <Chart.Marks<Types> seriesId="cost" />
                <Chart.Brush<Types>
                    focusable
                    aria-label="Range"
                    valueText={(state) => {
                        const id: "time" | "amount" | undefined =
                            state.view.ranges[0]?.axisId;
                        return id ?? "";
                    }}
                />
            </Chart.Layer>
            <Chart.LegendItem<Types> seriesId="revenue" />
            <Chart.DataTable<Types>
                seriesIds={["cost"]}
                rowHeight={20}
                defaultSort={{ seriesId: "cost", direction: "descending" }}
                onSortChange={(sort) => {
                    const id: "revenue" | "cost" | undefined = sort.seriesId;
                    use(id);
                }}
                header={<Chart.DataTableHeader<Types> seriesId="revenue" />}
            >
                {(row) => {
                    const id: "revenue" | "cost" | undefined =
                        row.cells[0]?.seriesId;
                    use(id);
                    return null;
                }}
            </Chart.DataTable>
        </Chart.Root>
    );
}

const TYPO_KEYS: readonly KeymapEntry<Types>[] = [
    {
        key: "h",
        action: "command",
        command: {
            command: "series.hide",
            // @ts-expect-error: a typo in a series id
            payload: { seriesId: "costs" },
        },
    },
    // @ts-expect-error: an action the keymap does not have
    { key: "j", action: "jump" },
];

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
            <Chart.Root<Types>
                document={DOCUMENT}
                data={data}
                onFocusChange={(focus) => {
                    const typo =
                        focus.level !== "chart" &&
                        // @ts-expect-error: a typo in a series id
                        focus.seriesId === "costs";
                    use(typo);
                }}
                keymap={(defaults) => [...defaults, ...TYPO_KEYS]}
                // @ts-expect-error: a navigation option that does not exist
                navigation={{ loop: true }}
            />
            {/* @ts-expect-error: a typo in an axis id */}
            <Chart.Gridlines<Types> axisId="amuont" />
            {/* @ts-expect-error: a typo in an axis id */}
            <Chart.Axis<Types> axisId="tiem" />
            {/* @ts-expect-error: a typo in a series id */}
            <Chart.LegendItem<Types> seriesId="revenu" />
            {/* @ts-expect-error: a typo in a series id */}
            <Chart.Marks<Types> seriesId="costs" />
            {/* @ts-expect-error: a typo in a series id */}
            <Chart.DataTable<Types> seriesIds={["costs"]} rowHeight={20}>
                {() => null}
            </Chart.DataTable>
            <Chart.DataTable<Types>
                rowHeight={20}
                // @ts-expect-error: a typo in a series id
                sort={{ seriesId: "revenu", direction: "ascending" }}
            />
        </Chart.Root>
    );
}

/** The namespace bound to the registry once: every part checks its ids with no type argument. */
const Parts = typedChart<Types>();

export function Bound(): React.ReactElement {
    return (
        <Parts.Root
            document={DOCUMENT}
            data={data}
            zoomAxisId="time"
            defaultHiddenSeries={["cost"]}
            brush={{ ranges: [{ axisId: "time", range: [0, 1] }] }}
            focusedPoint={{ seriesId: "revenue", index: 0 }}
            onBrushChange={(brush) => {
                const id: "time" | "amount" | undefined =
                    brush?.ranges[0]?.axisId;
                use(id);
            }}
        >
            <Parts.Plot>
                <Parts.Gridlines axisId="amount" />
                <Parts.Series>
                    {(series) => {
                        const id: "revenue" | "cost" = series.seriesId;
                        use(id);
                        return (
                            <>
                                <Parts.Area series={series} />
                                <Parts.Line
                                    series={series}
                                    className={(state) => {
                                        const id: "revenue" | "cost" =
                                            state.seriesId;
                                        return id;
                                    }}
                                />
                                <Parts.Bars series={series} />
                                <Parts.Points series={series}>
                                    {(point) => {
                                        const id: "revenue" | "cost" =
                                            point.seriesId;
                                        use(id);
                                        return <Parts.Point point={point} />;
                                    }}
                                </Parts.Points>
                            </>
                        );
                    }}
                </Parts.Series>
                <Parts.Axis axisId="time">
                    <Parts.AxisLine />
                    <Parts.AxisTicks>
                        {(tick, axis) => {
                            const id: "time" | "amount" = axis.axisId;
                            use(id);
                            return <Parts.AxisTick tick={tick} />;
                        }}
                    </Parts.AxisTicks>
                </Parts.Axis>
                <Parts.Crosshair scope="axis">
                    {(state) => {
                        const id: "revenue" | "cost" | undefined =
                            state.points[0]?.seriesId;
                        use(id);
                        return <Parts.CrosshairLine axisId="amount" />;
                    }}
                </Parts.Crosshair>
                <Parts.Brush />
                <Parts.BrushHandle edge="start" axisId="time" />
                <Parts.Marks seriesId="cost" />
            </Parts.Plot>
            <Parts.Tooltip>
                {(target, state) => {
                    const id: "revenue" | "cost" = target.seriesId;
                    use(id, state.points);
                    return null;
                }}
            </Parts.Tooltip>
            <Parts.Legend>
                {(series) => <Parts.LegendItem seriesId={series.id} />}
            </Parts.Legend>
            <Parts.LegendItem seriesId="revenue" />
        </Parts.Root>
    );
}

export function BoundTypos(): React.ReactElement {
    return (
        <Parts.Root
            document={DOCUMENT}
            data={data}
            // @ts-expect-error: a typo in an axis id
            zoomAxisId="tmie"
            // @ts-expect-error: a typo in a series id
            defaultHiddenSeries={["costs"]}
            // @ts-expect-error: a typo in a series id
            focusedPoint={{ seriesId: "revenu", index: 0 }}
        >
            {/* @ts-expect-error: a typo in a series id */}
            <Parts.LegendItem seriesId="revenu" />
            {/* @ts-expect-error: a typo in a series id */}
            <Parts.Marks seriesId="costs" />
            {/* @ts-expect-error: a typo in a series id */}
            <Parts.DataTable seriesId="costs" rowHeight={20}>
                {() => null}
            </Parts.DataTable>
            {/* @ts-expect-error: a typo in an axis id */}
            <Parts.Axis axisId="tiem" />
            {/* @ts-expect-error: a typo in an axis id */}
            <Parts.Gridlines axisId="amuont" />
            <Parts.Crosshair>
                {/* @ts-expect-error: a typo in an axis id */}
                <Parts.CrosshairLine axisId="amuont" />
            </Parts.Crosshair>
            {/* @ts-expect-error: a typo in an axis id */}
            <Parts.BrushHandle edge="end" axisId="tmie" />
            {/* @ts-expect-error: no such edge */}
            <Parts.BrushHandle edge="left" />
            <Parts.Legend>
                {(series) => (
                    // @ts-expect-error: a series id is not an axis id
                    <Parts.Axis axisId={series.id} />
                )}
            </Parts.Legend>
        </Parts.Root>
    );
}

export function GenericTypos(): React.ReactElement {
    // the same checks with the type argument on the part
    return (
        <Chart.Root<Types> document={DOCUMENT} data={data}>
            <Chart.Crosshair<Types>>
                {/* @ts-expect-error: a typo in an axis id */}
                <Chart.CrosshairLine<Types> axisId="amuont" />
            </Chart.Crosshair>
            {/* @ts-expect-error: a typo in an axis id */}
            <Chart.BrushHandle<Types> edge="end" axisId="tmie" />
            <Chart.Tooltip<Types>>
                {(target) => {
                    // @ts-expect-error: a typo in a series id
                    const wrong: "revenu" = target.seriesId;
                    use(wrong);
                    return null;
                }}
            </Chart.Tooltip>
        </Chart.Root>
    );
}

const hiddenIds = (state: ChartState<Types>) =>
    state.series.filter((series) => series.hidden).map((series) => series.id);

export function Outside(): null {
    const chart = useChartRef<Types>();
    chart.current?.model.run("series.hide", { seriesId: "cost" });
    // @ts-expect-error: a typo in a series id
    chart.current?.model.run("series.hide", { seriesId: "costs" });
    const hidden: readonly ("revenue" | "cost")[] | undefined =
        useChartSelector(hiddenIds, { chart });
    // @ts-expect-error: outside a root the value is undefined until the chart mounts
    const always: readonly ("revenue" | "cost")[] = useChartSelector(
        hiddenIds,
        { chart },
    );
    use(hidden, always);
    return null;
}

export function Hooks(): null {
    const inside: readonly ("revenue" | "cost")[] = useChartSelector(hiddenIds);
    const points = useChartHoverPoints<Types>();
    const pointId: "revenue" | "cost" | undefined = points[0]?.seriesId;
    const brushAxis: "time" | "amount" | undefined =
        useChartBrush<Types>()?.ranges[0]?.axisId;
    use(inside, pointId, brushAxis);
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
    // the toggle's props are typed: a boolean and a handler, not `unknown`
    const toggle = useChartLegendItem<Types>("revenue").props;
    const pressed: boolean = toggle["aria-pressed"];
    const click: () => void = toggle.onClick;
    const partName: string | undefined = toggle["data-charts-part"];
    use(pressed, click, partName);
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
