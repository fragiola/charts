<script setup lang="ts">
import type { Exchange } from "./assistant";
import { styles } from "./styles";

// The conversation, newest first: the request, each tool call as the JSON that was dispatched,
// what the model answered (applied, or the refusal's code, path and message), and the
// assistant's reply.

defineProps<{ exchanges: readonly Exchange[] }>();
</script>

<template>
    <p v-if="exchanges.length === 0" data-testid="transcript" :class="styles.empty">
        Pick a request: the calls and the chart's answers appear here.
    </p>
    <ol v-else data-testid="transcript" :class="styles.transcript">
        <li v-for="exchange in exchanges" :key="exchange.id" :class="styles.exchange">
            <p :class="styles.prompt">{{ exchange.prompt }}</p>
            <div
                v-for="step in exchange.steps"
                :key="step.call"
                :data-ok="step.result.ok ? '' : undefined"
                :class="styles.step"
            >
                <code :class="styles.call">{{ step.call }}</code>
                <span v-if="step.result.ok" :class="styles.applied">applied</span>
                <span v-else data-testid="refusal" :class="styles.refused">{{ step.result.error.code
                    }}{{ "path" in step.result.error && step.result.error.path
                        ? ` at ${step.result.error.path}`
                        : "" }}: {{ step.result.error.message }}</span>
            </div>
            <p :class="styles.reply">{{ exchange.reply }}</p>
        </li>
    </ol>
</template>
