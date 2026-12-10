<script lang="ts">
    import { useChart } from "@fragiola/charts-svelte";
    import { Kbd } from "#/components/ui/kbd";
    import { announce } from "../_kit/announce";
    import { styles } from "./styles";

    // The chart's keys, listed from the engine's own keymap (`engine.get("keymap")`) with the
    // app's words for each action. The list cannot drift from what the keys do: a remapped key
    // appears here by itself, and a right-to-left chart lists its mirrored arrows.

    const chart = useChart();
    const rows = $derived(announce.keyHelp(chart.engine.get("keymap")));
</script>

<section aria-label="Keys" class={styles.panel}>
    <p class={styles.panelTitle}>Keys, from the keymap</p>
    <dl data-testid="keys-help" class={styles.keysList}>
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
</section>
