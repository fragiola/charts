<script setup lang="ts">
import { useChart } from "@fragiola/charts-vue";
import { shallowRef } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import type { Types } from "./chart";
import { styles } from "./styles";
import { type Typo, typos } from "./typos";

// Runs the three typos and lists what the model answered to each.

const chart = useChart<Types>();
const answers = shallowRef<readonly Typo[]>([]);
</script>

<template>
    <div :class="styles.typos">
        <Clickable.Button variant="outline" size="sm" @click="answers = typos(chart.model)">
            Run three typos the compiler refuses
        </Clickable.Button>
        <ul data-testid="typos" :class="styles.typoList">
            <li v-for="typo in answers" :key="typo.code" :class="styles.typo">
                <code :class="styles.code">{{ typo.code }}</code>
                <span :class="styles.answer">{{ typo.answer }}</span>
            </li>
        </ul>
    </div>
</template>
