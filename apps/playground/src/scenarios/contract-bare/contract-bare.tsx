// The contract page for e2e (hidden): every part bare, no class, no children of the app's, so the
// test can check that each rendered element carries `data-charts-part` and nothing else of style.
// The second chart covers the parts the first does not draw: bars, points, the canvas, a layer
// under it and the selected points. The third one is the stacked, horizontal bars with a brush
// on their band axis and the tick labels of `/format` (the one text the adapter writes); the
// fourth has no data, so the empty state renders. The last two are a chart from rows whose parts
// have no children (the default structure of decision 177), without and with a `format`: the
// only text there is the series' ids, the rows' categories and the values `Intl` writes.
import {
    Chart,
    type ChartData,
    type ChartDocument,
    createChartData,
    type SeriesDescriptor,
    type SeriesSpec,
    type SeriesView,
    type Tick,
} from "@fragiola/charts-react";
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import {
    ChartAxisTickLabels,
    chartFormat,
} from "@fragiola/charts-react/format";
import * as React from "react";
import { dataset } from "../../kit/dataset/dataset.ts";

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time" },
        { id: "value", dimension: "y", scale: "linear" },
    ],
    series: [
        { id: "walk-1", kind: "line", xAxisId: "time", yAxisId: "value" },
        { id: "walk-2", kind: "area", xAxisId: "time", yAxisId: "value" },
    ],
};

const draw = (series: SeriesView) =>
    series.kind === "area" ? <Chart.Area /> : <Chart.Line />;
const tick = (value: Tick) => <Chart.AxisTick tick={value} />;
const item = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} />
);

const months = dataset.months();

const SMALL: ChartDocument = {
    version: 1,
    axes: [
        {
            id: "month",
            dimension: "x",
            scale: "band",
            categories: months.categories,
        },
        { id: "index", dimension: "x", scale: "linear" },
        { id: "value", dimension: "y", scale: "linear" },
    ],
    series: [
        { id: "product-1", kind: "bar", xAxisId: "month", yAxisId: "value" },
        { id: "product-2", kind: "line", xAxisId: "index", yAxisId: "value" },
        {
            id: "product-3",
            kind: "scatter",
            xAxisId: "index",
            yAxisId: "value",
        },
    ],
};

const drawSmall = (series: SeriesView) =>
    series.kind === "bar" ? (
        <Chart.Bars />
    ) : (
        <>
            <Chart.Line />
            <Chart.Points />
        </>
    );

const STACKED: ChartDocument = {
    version: 1,
    axes: [
        {
            id: "month",
            dimension: "y",
            scale: "band",
            categories: ["jan", "feb", "mar", "apr"],
            barMode: "stacked",
        },
        { id: "amount", dimension: "x", scale: "linear" },
    ],
    series: [
        { id: "north", kind: "bar", xAxisId: "amount", yAxisId: "month" },
        { id: "south", kind: "bar", xAxisId: "amount", yAxisId: "month" },
    ],
};

/** Horizontal bars: the value is `x`, the band's place `y`. */
function stackedData(): ChartData {
    const data = createChartData();
    const y = new Float64Array([0, 1, 2, 3]);
    data.set(
        "north",
        { x: new Float64Array([30, 50, 20, 40]), y },
        { sorted: false },
    );
    data.set(
        "south",
        { x: new Float64Array([10, 25, 35, 15]), y },
        { sorted: false },
    );
    return data;
}

const BRUSH_AXES = ["month"] as const;
const BRUSHED = { ranges: [{ axisId: "month", range: [1, 3] as const }] };
const drawBars = () => <Chart.Bars />;

// the app's text is what a live region and a data table hold: here, none
const silent = () => "";
const noCells = () => null;
const TABLE_SERIES = ["product-2"];

const ROWS = [
    { month: "Jan", revenue: 1200, cost: 800, units: 300, rate: 410 },
    { month: "Feb", revenue: 1800, cost: 950, units: 450, rate: 380 },
    { month: "Mar", revenue: 1500, cost: 1100, units: 380, rate: 520 },
    { month: "Apr", revenue: 2100, cost: 1000, units: 520, rate: 470 },
];
const ROW_SERIES: readonly SeriesSpec[] = [
    { kind: "bar", x: "month", y: "cost" },
    { kind: "area", x: "month", y: "units" },
    { kind: "line", x: "month", y: "revenue" },
    { kind: "scatter", x: "month", y: "rate" },
];
const FORMAT = chartFormat({ locale: "en-US" });

/** A chart from rows drawn by the parts' default structure: no children, no class. */
function Defaults(props: { format?: typeof FORMAT }) {
    return (
        <Chart.Root
            rows={ROWS}
            series={ROW_SERIES}
            format={props.format}
            className="h-[240px]"
        >
            <Chart.Plot>
                <Chart.Series />
                <Chart.Axis axisId="x" />
                <Chart.Axis axisId="y" />
            </Chart.Plot>
            <Chart.Legend />
            <Chart.Tooltip scope="axis" />
            <Chart.DataTable rowHeight={20} />
        </Chart.Root>
    );
}

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
export const DOCUMENTS: readonly ChartDocument[] = [DOCUMENT, SMALL, STACKED];

export default function ContractBare() {
    // a data store is followed by identity: each chart keeps its own for its life
    const [walks] = React.useState(dataset.walks);
    const [stacked] = React.useState(stackedData);
    const [none] = React.useState(createChartData);
    return (
        <>
            <div data-testid="contract" className="h-[300px] w-[800px]">
                <Chart.Root
                    document={DOCUMENT}
                    data={walks}
                    insets={{ start: 40, bottom: 20 }}
                    className="h-[300px]"
                    announce={silent}
                >
                    <Chart.Plot>
                        <Chart.Gridlines axisId="value" />
                        <Chart.Series>{draw}</Chart.Series>
                        <Chart.Brush />
                        <Chart.BrushHandle edge="start" />
                        <Chart.BrushHandle edge="end" />
                        <Chart.Axis axisId="time">
                            <Chart.AxisLine />
                            <Chart.AxisTicks />
                        </Chart.Axis>
                        <Chart.Axis axisId="value">
                            <Chart.AxisTicks>{tick}</Chart.AxisTicks>
                        </Chart.Axis>
                        <Chart.Crosshair scope="axis">
                            <Chart.CrosshairLine axisId="time" />
                            <Chart.CrosshairLine axisId="value" />
                            <Chart.CrosshairMarker />
                        </Chart.Crosshair>
                    </Chart.Plot>
                    <Chart.Tooltip scope="axis" side="top" offset={10}>
                        {() => null}
                    </Chart.Tooltip>
                    <Chart.Empty />
                    <Chart.Legend>{item}</Chart.Legend>
                </Chart.Root>
            </div>
            <div data-testid="contract-small" className="h-[240px] w-[600px]">
                <Chart.Root
                    document={SMALL}
                    data={months.data}
                    zoomAxisId="index"
                    insets={{ start: 40, bottom: 20 }}
                    className="h-[240px]"
                >
                    <Chart.Layer>
                        <Chart.Gridlines axisId="value" />
                    </Chart.Layer>
                    <ChartCanvas kind="scatter" />
                    <Chart.Plot>
                        <Chart.Series kind={["bar", "line"]}>
                            {drawSmall}
                        </Chart.Series>
                        <Chart.SelectedPoints />
                        <Chart.Crosshair />
                        <Chart.FocusIndicator />
                    </Chart.Plot>
                    <Chart.LiveRegion format={silent} />
                    <Chart.DataTable
                        seriesIds={TABLE_SERIES}
                        rowHeight={20}
                        header={null}
                    >
                        {noCells}
                    </Chart.DataTable>
                </Chart.Root>
            </div>
            <div data-testid="contract-stacked" className="h-[240px] w-[600px]">
                <Chart.Root
                    document={STACKED}
                    data={stacked}
                    brushAxisIds={BRUSH_AXES}
                    defaultBrush={BRUSHED}
                    insets={{ start: 40, bottom: 30 }}
                    className="h-[240px]"
                >
                    <Chart.Plot>
                        <Chart.Series>{drawBars}</Chart.Series>
                        <Chart.Axis axisId="month">
                            <ChartAxisTickLabels locale="en-US" />
                        </Chart.Axis>
                        <Chart.Axis axisId="amount">
                            <Chart.AxisLine />
                            <ChartAxisTickLabels locale="en-US" />
                        </Chart.Axis>
                        <Chart.Brush />
                        <Chart.BrushHandle edge="start" />
                        <Chart.BrushHandle edge="end" />
                        <Chart.Crosshair />
                    </Chart.Plot>
                    <Chart.Legend reversed>{item}</Chart.Legend>
                </Chart.Root>
            </div>
            <div data-testid="contract-empty" className="h-[160px] w-[400px]">
                <Chart.Root
                    document={DOCUMENT}
                    data={none}
                    className="h-[160px]"
                >
                    <Chart.Plot>
                        <Chart.Series>{draw}</Chart.Series>
                    </Chart.Plot>
                    <Chart.Empty />
                </Chart.Root>
            </div>
            <div data-testid="contract-default" className="h-[240px] w-[600px]">
                <Defaults />
            </div>
            <div
                data-testid="contract-default-format"
                className="h-[240px] w-[600px]"
            >
                <Defaults format={FORMAT} />
            </div>
        </>
    );
}
