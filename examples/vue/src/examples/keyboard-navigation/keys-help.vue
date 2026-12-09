<script setup lang="ts">
import { useChart } from "@fragiola/charts-vue";
import { computed } from "vue";
import { Kbd } from "#/components/ui/kbd";
import { announce } from "../_kit/announce";
import { styles } from "./styles";

// The chart's keys, listed from the engine's own keymap (`engine.get("keymap")`) with the app's
// words for each action. The list cannot drift from what the keys do: a remapped key appears here
// by itself, and a right-to-left chart lists its mirrored arrows.

const chart = useChart();
const rows = computed(() => announce.keyHelp(chart.engine.get("keymap")));
</script>

<template>
    <section aria-label="Keys" :class="styles.panel">
        <p :class="styles.panelTitle">Keys, from the keymap</p>
        <dl data-testid="keys-help" :class="styles.keysList">
            <div v-for="row in rows" :key="row.action" :class="styles.keysRow">
                <dt :class="styles.keysTerm">
                    <Kbd v-for="key in row.keys" :key="key">{{ key }}</Kbd>
                </dt>
                <dd :class="styles.keysAction">{{ row.label }}</dd>
            </div>
        </dl>
    </section>
</template>
