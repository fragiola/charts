<script lang="ts">
    import { useChart } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import type { Types } from "./chart";
    import { styles } from "./styles";
    import { type Typo, typos } from "./typos";

    // Runs the three typos and lists what the model answered to each.

    const chart = useChart<Types>();
    let answers = $state.raw<readonly Typo[]>([]);
</script>

<div class={styles.typos}>
    <Clickable.Button variant="outline" size="sm" onclick={() => (answers = typos(chart.model))}>
        Run three typos the compiler refuses
    </Clickable.Button>
    <ul data-testid="typos" class={styles.typoList}>
        {#each answers as typo (typo.code)}
            <li class={styles.typo}>
                <code class={styles.code}>{typo.code}</code>
                <span class={styles.answer}>{typo.answer}</span>
            </li>
        {/each}
    </ul>
</div>
