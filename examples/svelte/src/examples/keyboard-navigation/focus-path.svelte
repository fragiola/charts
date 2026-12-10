<script lang="ts">
    import { type ChartState, useChart, useChartSelector } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import { format } from "../_kit/format";
    import { styles } from "./styles";

    // Where the focus is, read from the model, and four buttons that move it. The buttons run the
    // commands the keys run (`focus.previous`, `focus.next`, `focus.in`, `focus.out`): the focus
    // is not the keyboard's alone, so a switch device, a voice command or an assistant can walk
    // the chart the same way. `model.can` says whether a move would do anything.

    let { nameOf }: { nameOf: (seriesId: string) => string } = $props();

    const chart = useChart();
    // the two fields the focus is made of: a point wins over a series
    const point = useChartSelector((state: ChartState) => state.focusedPoint);
    const series = useChartSelector((state: ChartState) => state.focusedSeriesId);
    const seriesId = $derived(series.current ?? point.current?.seriesId);
    const level = $derived(point.current ? "point" : seriesId ? "series" : "chart");

    const MOVES = [
        { command: "focus.previous", label: "Previous" },
        { command: "focus.next", label: "Next" },
        { command: "focus.in", label: "In" },
        { command: "focus.out", label: "Out" },
    ] as const;
    // whether each move would do anything, asked again whenever the chart's state changes
    const state = useChartSelector((value: ChartState) => value);
    const can = $derived.by(() => {
        void state.current;
        return MOVES.map(({ command }) => chart.model.can(command, {}));
    });
</script>

<div class={styles.path}>
    <output data-testid="focus-path" data-level={level} class={styles.pathText}>
        Focus: Chart{seriesId ? ` › ${nameOf(seriesId)}` : ""}{point.current
            ? ` › ${format.month(point.current.index)}`
            : ""}
    </output>
    {#each MOVES as move, index (move.command)}
        <Clickable.Button
            variant="outline"
            size="sm"
            disabled={!can[index]}
            onclick={() => chart.model.run(move.command, {})}
        >
            {move.label}
        </Clickable.Button>
    {/each}
</div>
