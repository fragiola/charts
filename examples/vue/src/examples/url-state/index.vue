<script setup lang="ts">
import {
    Chart,
    type ChartDocument,
    type CommandError,
    restoreCommands,
    useChartRef,
} from "@fragiola/charts-vue";
import { shallowRef, watch } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { urlState } from "../_kit/url-state";
import { styles } from "./styles";

// The chart's state in the URL, as app code. Zoom, hide a city or select a point and the
// address follows (its hash here, so the page's own query is left alone); open that address, or
// reload, and the chart is back where it was. Reading is the careful half: a URL is untrusted
// input, so `_kit/url-state.ts` parses it loosely, the library's `restoreCommands` turns it into
// commands, and `dispatch` validates them. A link that asks for something the chart cannot do
// is refused as a whole, with the reason as data, and the chart stays as it was.

const NAMES: Record<string, string> = { lisbon: "Lisbon", porto: "Porto" };

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "temperature", dimension: "y", scale: "linear", nice: true },
    ],
    series: CITY_IDS.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "day",
        yAxisId: "temperature",
    })),
};

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

/** The commits this example runs from a link: tagged, so a listener can tell them apart. */
const URL_META = { source: "url" } as const;

/** Two links someone might send: one the chart can follow, one it cannot. */
const SHARED_LINK = `view=day:${Date.UTC(2025, 5, 1)}~${Date.UTC(2025, 8, 1)}&hidden=porto&select=lisbon.200`;
const BROKEN_LINK = `view=day:${Date.UTC(2025, 5, 1)}~${Date.UTC(2025, 8, 1)}&select=madrid.12`;

const data = demo.temperatures();
const chart = useChartRef();
const link = shallowRef("");
const refusal = shallowRef<CommandError | null>(null);

/** Takes the chart to what a query string asks for, or says why it cannot. */
function restore(search: string) {
    const model = chart.value?.model;
    if (!model) return;
    const commands = restoreCommands(
        model.get("chart-state"),
        urlState.decode(search),
    );
    if (commands.length === 0) {
        refusal.value = null;
        return;
    }
    // one batch: all of the link applies, or none of it
    const result = model.dispatch(
        { command: "batch", payload: { commands } },
        { meta: URL_META },
    );
    refusal.value = result.ok ? null : result.error;
}

watch(
    () => chart.value?.model,
    (model, _, onCleanup) => {
        if (!model) return;
        const fromAddress = () => restore(window.location.hash.slice(1));
        fromAddress();
        window.addEventListener("hashchange", fromAddress);
        // each finished commit is written to the address: a gesture's steps are skipped
        const stop = model.subscribe((event) => {
            if (event.transient) return;
            const search = urlState.encode(event.after);
            link.value = search;
            // a change the person made answers the last refusal
            if (event.meta.source !== URL_META.source) refusal.value = null;
            // replaced, not pushed: the page's back button stays the page's
            window.history.replaceState(
                null,
                "",
                `${window.location.pathname}${window.location.search}${search ? `#${search}` : ""}`,
            );
        });
        link.value = urlState.encode(model.get("chart-state"));
        onCleanup(() => {
            window.removeEventListener("hashchange", fromAddress);
            stop();
        });
    },
    { immediate: true },
);
</script>

<template>
    <div :class="styles.layout">
        <div :class="styles.bar">
            <Clickable.Button variant="outline" size="sm" @click="restore(SHARED_LINK)">
                Open a shared link
            </Clickable.Button>
            <Clickable.Button variant="outline" size="sm" @click="restore(BROKEN_LINK)">
                Open a broken link
            </Clickable.Button>
            <Clickable.Button variant="outline" size="sm" @click="restore('')">
                Clear
            </Clickable.Button>
        </div>
        <output data-testid="link" :class="styles.link">
            {{ link ? `#${link}` : "Nothing to share yet: zoom, hide a city or select a point" }}
        </output>
        <p v-if="refusal" role="alert" data-testid="refusal" :class="styles.refusal">
            The link was refused, and nothing changed: {{ refusal.code
            }}{{ refusal.path ? ` at ${refusal.path}` : "" }}. {{ refusal.message }}
        </p>
        <Chart.Root
            :document="DOCUMENT"
            :data="data"
            :insets="INSETS"
            :chart-ref="chart"
            data-testid="chart"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Daily mean temperature, Lisbon and Porto, 2025"
                aria-roledescription="line chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="temperature" :line-class="styles.gridline" />
                <Chart.Series>
                    <Chart.Line>
                        <template #render="{ props, state }">
                            <path v-bind="props" :class="[styles.series(state), styles.line]" />
                        </template>
                    </Chart.Line>
                </Chart.Series>
                <Chart.Brush :class="styles.brush" />
                <Chart.Axis axis-id="day">
                    <Chart.AxisTicks v-slot="{ tick, axis }">
                        <Chart.AxisTick :tick="tick">
                            <line :y2="5" :class="styles.tickMark" />
                            <text :y="20" text-anchor="middle" :class="styles.tickLabel">
                                {{ format.tick(tick.value, axis.interval) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axis-id="temperature">
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <text :x="-8" dy="0.32em" text-anchor="end" :class="styles.tickLabel">
                                {{ format.number(tick.value) }}°
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.SelectedPoints v-slot="{ point }">
                    <Chart.Point :point="point" :class="styles.selectedPoint(point.seriesId)" />
                </Chart.SelectedPoints>
                <Chart.Crosshair v-slot="crosshair">
                    <Chart.CrosshairLine :class="styles.crosshairLine" />
                    <Chart.CrosshairMarker :class="styles.crosshairMarker(crosshair)" />
                </Chart.Crosshair>
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip
                data-testid="tooltip"
                :offset="12"
                :class="styles.tooltip"
                v-slot="{ target }"
            >
                <span :class="styles.tooltipSeries(target.seriesId)">{{ NAMES[target.seriesId] }}</span>
                <span :class="styles.tooltipDay">{{ format.day(target.x) }}</span>
                <span :class="styles.tooltipValue">{{ format.number(target.y) }} °C</span>
            </Chart.Tooltip>
            <Chart.Legend role="group" aria-label="Cities" :class="styles.legend" v-slot="{ series }">
                <Chart.LegendItem :series-id="series.id" :class="styles.legendItem">
                    <span aria-hidden="true" :class="styles.swatch(series.id)" />
                    {{ NAMES[series.id] }}
                </Chart.LegendItem>
            </Chart.Legend>
        </Chart.Root>
    </div>
</template>
