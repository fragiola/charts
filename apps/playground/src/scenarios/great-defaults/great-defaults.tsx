// Great defaults: three charts from rows and a list of series kinds, with no scale, domain, tick
// or colour configuration. `inferChart` writes each document (scales from the fields' types,
// domains from the values, zero under the bars), the tick density follows the plot's pixels, the
// labels come from `@fragiola/charts-react/format` (`Intl`, in the browser's locale and the
// chart's time zone), and each series takes the theme's colour of its index
// (`data-series-index`).
import {
    type AxisView,
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type ChartSpec,
    createChartData,
    createDataTable,
    fillChartData,
    inferChart,
    type SeriesDescriptor,
    type SeriesView,
    type Tick,
    useChart,
} from "@fragiola/charts-react";
import { formatAxisTicks } from "@fragiola/charts-react/format";
import { useMemo } from "react";

const INSETS = { top: 36, bottom: 40, start: 52, end: 16 };

/** Every chart's colours: a series' is the theme's colour of its index, whatever its id. */
const BY_INDEX =
    "data-[series-index='1']:text-series-1 data-[series-index='2']:text-series-2 data-[series-index='3']:text-series-3 data-[series-index='4']:text-series-4 data-[series-index='5']:text-series-5 data-[series-index='6']:text-series-6";

/** Ninety days from the first of January 2026, on the browser's own calendar. */
const DAILY = Array.from({ length: 90 }, (_, index) => ({
    day: new Date(2026, 0, 1 + index),
    visits: Math.round(420 + 90 * Math.sin(index / 7) + index * 2.5),
    signups: Math.round(80 + 30 * Math.cos(index / 5) + index * 0.4),
}));

const TEAMS = [
    { team: "Design", opened: 18, closed: 24 },
    { team: "Web", opened: 42, closed: 35 },
    { team: "Mobile", opened: 31, closed: 29 },
    { team: "Data", opened: 12, closed: 17 },
    { team: "Support", opened: 55, closed: 61 },
];

/** A fixed pseudo-random sequence: the same points on every load. */
function sample(count: number) {
    let seed = 7;
    const next = () => {
        seed = (seed * 16_807) % 2_147_483_647;
        return seed / 2_147_483_647;
    };
    return Array.from({ length: count }, () => {
        const hours = 0.5 + next() * 9;
        return { hours, score: 35 + hours * 5.5 + (next() - 0.5) * 24 };
    });
}
const SESSIONS = sample(160);

const drawBar = (bar: Parameters<typeof Chart.Bar>[0]["bar"]) => (
    <Chart.Bar bar={bar} className="fill-current" />
);
const drawPoint = (point: Parameters<typeof Chart.Point>[0]["point"]) => (
    <Chart.Point point={point} r={2.5} className="fill-current opacity-70" />
);
/** Each kind's mark, in the series' colour. */
const draw = (series: SeriesView) =>
    series.kind === "bar" ? (
        <Chart.Bars>{drawBar}</Chart.Bars>
    ) : series.kind === "scatter" ? (
        <Chart.Points>{drawPoint}</Chart.Points>
    ) : (
        <Chart.Line className="stroke-current stroke-[1.5]" />
    );

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem
        seriesId={series.id}
        className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs hover:bg-soft focus-visible:outline-2 focus-visible:outline-ring data-hidden:line-through ${BY_INDEX}`}
    >
        <span aria-hidden className="size-2.5 rounded-sm bg-current" />
        {/* the field's own name: the rows' word, not the library's */}
        <span className="text-contrast">{series.id}</span>
    </Chart.LegendItem>
);

/** An axis' labels by tick value, formatted once per axis as drawn. */
const labels = new WeakMap<AxisView, Map<number, readonly string[]>>();

function Labels(props: { axisId: string }) {
    const { model } = useChart();
    const tick = useMemo(() => {
        const timeZone = model.get("time-zone");
        const categories = model.get("axis-by", {
            id: props.axisId,
        })?.categories;
        const linesOf = (value: number, axis: AxisView | undefined) => {
            if (!axis) return [];
            let known = labels.get(axis);
            if (!known) {
                known = new Map(
                    formatAxisTicks(axis, {
                        timeZone,
                        ...(categories ? { categories } : {}),
                    }).map((label) => [label.value, label.lines]),
                );
                labels.set(axis, known);
            }
            return known.get(value) ?? [];
        };
        return (each: Tick, axis: ChartAxisState) => (
            <Chart.AxisTick tick={each}>
                {axis.dimension === "x" ? (
                    <text
                        textAnchor="middle"
                        className="fill-muted text-[11px]"
                    >
                        {linesOf(each.value, axis.axis).map((line, index) => (
                            <tspan key={line} x={0} y={16 + index * 13}>
                                {line}
                            </tspan>
                        ))}
                    </text>
                ) : (
                    <text
                        x={-8}
                        dy="0.32em"
                        textAnchor="end"
                        className="fill-muted text-[11px]"
                    >
                        {linesOf(each.value, axis.axis)[0]}
                    </text>
                )}
            </Chart.AxisTick>
        );
    }, [model, props.axisId]);
    return (
        <Chart.Axis axisId={props.axisId} data-testid={`axis-${props.axisId}`}>
            <Chart.AxisTicks>{tick}</Chart.AxisTicks>
        </Chart.Axis>
    );
}

function DefaultChart(props: {
    id: string;
    title: string;
    rows: readonly object[];
    spec: ChartSpec;
}) {
    // everything the chart needs, from the rows and the list of series
    const { document, data } = useMemo(() => {
        const table = createDataTable(props.rows);
        const store = createChartData();
        fillChartData(store, props.spec, table);
        return { document: inferChart(props.spec, table), data: store };
    }, [props.rows, props.spec]);
    return (
        <figure className="flex flex-col gap-2">
            <figcaption className="text-sm font-medium">
                {props.title}
            </figcaption>
            <Chart.Root
                document={document}
                data={data}
                insets={INSETS}
                data-testid={props.id}
                className="relative h-72 w-full select-none rounded-lg border border-line bg-base"
            >
                <Chart.Plot aria-label={props.title} className="outline-none">
                    <Chart.Gridlines axisId="y" lineClassName="stroke-line" />
                    <Chart.Series itemClassName={BY_INDEX}>{draw}</Chart.Series>
                    <Labels axisId="x" />
                    <Labels axisId="y" />
                    <Chart.FocusIndicator
                        r={6}
                        className="fill-none stroke-contrast stroke-2"
                    />
                </Chart.Plot>
                <Chart.Legend className="absolute start-13 top-2 flex gap-1">
                    {legendItem}
                </Chart.Legend>
            </Chart.Root>
        </figure>
    );
}

const LINES: ChartSpec = {
    series: [
        { kind: "line", x: "day", y: "visits" },
        { kind: "line", x: "day", y: "signups" },
    ],
};
const BARS: ChartSpec = {
    series: [
        { kind: "bar", x: "team", y: "opened" },
        { kind: "bar", x: "team", y: "closed" },
    ],
};
const SCATTER: ChartSpec = {
    series: [{ kind: "scatter", x: "hours", y: "score" }],
};

/** The documents this scenario mounts (tests/playground-documents.test.ts validates them). */
const CHARTS: readonly (readonly [readonly object[], ChartSpec])[] = [
    [DAILY, LINES],
    [TEAMS, BARS],
    [SESSIONS, SCATTER],
];
export const DOCUMENTS: readonly ChartDocument[] = CHARTS.map(([rows, spec]) =>
    inferChart(spec, createDataTable(rows)),
);

export default function GreatDefaults() {
    return (
        <div className="grid gap-6 xl:grid-cols-2">
            <DefaultChart
                id="defaults-line"
                title="Visits and signups per day"
                rows={DAILY}
                spec={LINES}
            />
            <DefaultChart
                id="defaults-bars"
                title="Issues opened and closed by team"
                rows={TEAMS}
                spec={BARS}
            />
            <DefaultChart
                id="defaults-scatter"
                title="Score by hours of practice"
                rows={SESSIONS}
                spec={SCATTER}
            />
        </div>
    );
}
