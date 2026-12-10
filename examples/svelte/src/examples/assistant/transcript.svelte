<script lang="ts">
    import type { Exchange } from "./assistant";
    import { styles } from "./styles";

    // The conversation, newest first: the request, each tool call as the JSON that was
    // dispatched, what the model answered (applied, or the refusal's code, path and message), and
    // the assistant's reply.

    let { exchanges }: { exchanges: readonly Exchange[] } = $props();
</script>

{#if exchanges.length === 0}
    <p data-testid="transcript" class={styles.empty}>
        Pick a request: the calls and the chart's answers appear here.
    </p>
{:else}
    <ol data-testid="transcript" class={styles.transcript}>
        {#each exchanges as exchange (exchange.id)}
            <li class={styles.exchange}>
                <p class={styles.prompt}>{exchange.prompt}</p>
                {#each exchange.steps as step (step.call)}
                    <div data-ok={step.result.ok ? "" : undefined} class={styles.step}>
                        <code class={styles.call}>{step.call}</code>
                        {#if step.result.ok}
                            <span class={styles.applied}>applied</span>
                        {:else}
                            {@const error = step.result.error}
                            <span data-testid="refusal" class={styles.refused}
                                >{error.code}{"path" in error && error.path ? ` at ${error.path}` : ""}: {error.message}</span
                            >
                        {/if}
                    </div>
                {/each}
                <p class={styles.reply}>{exchange.reply}</p>
            </li>
        {/each}
    </ol>
{/if}
