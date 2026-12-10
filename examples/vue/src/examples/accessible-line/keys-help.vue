<script setup lang="ts">
import { useChart } from "@fragiola/charts-vue";
import { computed } from "vue";
import { Kbd } from "#/components/ui/kbd";
import { announce } from "../_kit/announce";
import { styles } from "./styles";

// The chart's keys, listed from the engine's own keymap with the app's words for each action: the
// help cannot drift from what the keys do, and a right-to-left chart lists its mirrored arrows.

const chart = useChart();
const rows = computed(() => announce.keyHelp(chart.engine.get("keymap")));
</script>

<template>
    <details :class="styles.keys" data-testid="keys-help">
        <summary :class="styles.keysSummary">
            Keyboard: Tab to the chart, then
        </summary>
        <dl :class="styles.keysList">
            <div v-for="row in rows" :key="row.action" :class="styles.keysRow">
                <dt :class="styles.keysTerm">
                    <Kbd v-for="key in row.keys" :key="key">{{ key }}</Kbd>
                </dt>
                <dd :class="styles.keysAction">{{ row.label }}</dd>
            </div>
        </dl>
    </details>
</template>
