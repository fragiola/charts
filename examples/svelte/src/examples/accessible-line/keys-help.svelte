<script lang="ts">
    import { useChart } from "@fragiola/charts-svelte";
    import { Kbd } from "#/components/ui/kbd";
    import { announce } from "../_kit/announce";
    import { styles } from "./styles";

    // The chart's keys, listed from the engine's own keymap with the app's words for each action:
    // the help cannot drift from what the keys do, and a right-to-left chart lists its mirrored
    // arrows.

    const chart = useChart();
    const rows = $derived(announce.keyHelp(chart.engine.get("keymap")));
</script>

<details class={styles.keys} data-testid="keys-help">
    <summary class={styles.keysSummary}>Keyboard: Tab to the chart, then</summary>
    <dl class={styles.keysList}>
        {#each rows as row (row.action)}
            <div class={styles.keysRow}>
                <dt class={styles.keysTerm}>
                    {#each row.keys as key (key)}
                        <Kbd>{key}</Kbd>
                    {/each}
                </dt>
                <dd class={styles.keysAction}>{row.label}</dd>
            </div>
        {/each}
    </dl>
</details>
