<script setup lang="ts">
import {
    type AnnounceFormatter,
    Chart,
    type ChartAnnouncement,
    type ChartDocument,
    type KeymapEntry,
} from "@fragiola/charts-vue";
import { ref } from "vue";
import { announce } from "../_kit/announce";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import FocusPath from "./focus-path.vue";
import KeysHelp from "./keys-help.vue";
import MonthBars from "./month-bars.vue";
import { styles } from "./styles";

// Structured navigation, made visible. The plot is one tab stop and the focus is model state with
// three levels: the chart, a series, a bar. The arrows walk a level, Enter goes in, Escape comes
// out, Up and Down change series at the same month. Under the chart, three things a sighted person
// normally never sees: where the focus is (read from the model), what a screen reader was just
// told (each record turned into this app's sentence), and the keys, listed from the engine's own
// keymap. The keymap is data: this example adds J and K to it, and the help shows them without
// being told. The buttons move the focus with the same commands the keys run.

const NAMES: Record<string, string> = {
    core: "Core",
    cloud: "Cloud",
    support: "Support",
};
const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

function documentOf(months: readonly string[]): ChartDocument {
    return {
        version: 1,
        axes: [
            { id: "month", dimension: "x", scale: "band", categories: months },
            { id: "revenue", dimension: "y", scale: "linear", nice: true },
        ],
        series: Object.keys(NAMES).map((id) => ({
            id,
            kind: "bar" as const,
            xAxisId: "month",
            yAxisId: "revenue",
        })),
    };
}

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

/** Past the last bar comes the first again, and Enter goes back to the bar Escape left. */
const NAVIGATION = { wrap: true, remember: true };

/** The default keys, plus J and K for next and previous: a stable function. */
const withLetters = (defaults: readonly KeymapEntry[]): KeymapEntry[] => [
    ...defaults,
    { key: "j", action: "next", command: { command: "focus.next" } },
    { key: "k", action: "previous", command: { command: "focus.previous" } },
];

/** The records are the library's, the sentences are the app's. */
const sentenceOf = announce.formatter({
    seriesName: nameOf,
    x: format.month,
    y: (value) => `${format.number(value)} thousand dollars`,
});

const { data, months } = demo.revenue();
const document = documentOf(months);
/** the last sentences, newest first: what the live region was given */
const heard = ref<readonly string[]>([]);
// the root's live region calls this for each record, and says what it returns
const say: AnnounceFormatter = (record: ChartAnnouncement) => {
    const sentence = sentenceOf(record);
    if (sentence) heard.value = [sentence, ...heard.value].slice(0, 4);
    return sentence;
};
</script>

<template>
    <Chart.Root
        :document="document"
        :data="data"
        :insets="INSETS"
        :navigation="NAVIGATION"
        :keymap="withLetters"
        :announce="say"
        :class="styles.root"
    >
        <div data-testid="chart" :class="styles.frame">
            <Chart.Plot
                aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
                aria-roledescription="bar chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="revenue" :line-class="styles.gridline" />
                <Chart.Series>
                    <MonthBars />
                </Chart.Series>
                <Chart.Axis axis-id="month">
                    <Chart.AxisLine :class="styles.axisLine" />
                    <!-- a band axis' tick value is its category's index -->
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <text :y="20" text-anchor="middle" :class="styles.tickLabel">
                                {{ format.month(tick.value) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axis-id="revenue">
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <text :x="-8" dy="0.32em" text-anchor="end" :class="styles.tickLabel">
                                {{ format.number(tick.value) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.FocusIndicator :r="6" data-testid="focus-indicator" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Legend role="group" aria-label="Product lines" :class="styles.legend" v-slot="{ series }">
                <Chart.LegendItem :series-id="series.id" :class="styles.legendItem">
                    <span aria-hidden="true" :class="styles.swatch(series.id)" />
                    {{ nameOf(series.id) }}
                </Chart.LegendItem>
            </Chart.Legend>
        </div>
        <!-- inside the root, where the composables find the model and the engine -->
        <FocusPath :name-of="nameOf" />
        <section aria-label="Announcements" :class="styles.panel">
            <p :class="styles.panelTitle">What a screen reader hears</p>
            <ol data-testid="heard" :class="styles.heard">
                <li v-if="heard.length === 0" :class="styles.heardEmpty">
                    Nothing yet: Tab to the chart and press an arrow.
                </li>
                <!-- newest first: the position is the identity -->
                <li v-for="(sentence, index) in heard" v-else :key="index" :class="styles.heardItem">
                    {{ sentence }}
                </li>
            </ol>
        </section>
        <KeysHelp />
    </Chart.Root>
</template>
