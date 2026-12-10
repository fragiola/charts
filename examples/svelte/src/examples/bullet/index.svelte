<script lang="ts">
    import { type Annotation, Chart } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { styles } from "./styles";

    // A bullet chart, as a recipe: three pieces the library already has. Each result is a
    // horizontal bar (the category field is the series' y). The poor, fair and good ranges
    // behind the bars are band annotations on the value axis, drawn under the series; their
    // `extent: true` takes the axis to the end of the good range (`extents="data"`). Each target
    // is a `rule` series whose base is its value: a segment of no length, with a cap across it
    // (`<Chart.Rules cap />`) that reads as the target's tick.

    const results = [
        { channel: "Search", signups: 31, target: 35 },
        { channel: "Referral", signups: 24, target: 20 },
        { channel: "Social", signups: 12, target: 18 },
        { channel: "Email", signups: 41, target: 38 },
    ];
    const series = [
        { kind: "bar", x: "signups", y: "channel", id: "Signups" },
        { kind: "rule", x: "target", y: "channel", base: "target", id: "Target" },
    ] as const;
    const format = chartFormat({ locale: "en" });
    /** the channel names are longer than a number: more room at the start */
    const insets = { start: 72 };

    const ranges: readonly Annotation[] = [
        { id: "poor", kind: "band", ranges: [{ axisId: "x", range: [0, 15] }] },
        { id: "fair", kind: "band", ranges: [{ axisId: "x", range: [15, 30] }] },
        {
            id: "good",
            kind: "band",
            ranges: [{ axisId: "x", range: [30, 50] }],
            extent: true,
        },
    ];
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>
        Signups by channel this month against their targets, thousands
    </figcaption>
    <Chart.Root
        rows={results}
        {series}
        annotations={ranges}
        extents="data"
        {format}
        {insets}
        height={280}
        class={styles.root}
    >
        <Chart.Plot
            aria-label="Signups by channel this month, each against its target, over poor, fair and good ranges"
            aria-roledescription="bullet chart"
            class={styles.plot}
        >
            <Chart.Annotations kind="band">
                {#snippet children(annotation)}
                    <Chart.Annotation {annotation} class={styles.range} />
                {/snippet}
            </Chart.Annotations>
            <Chart.Series class={styles.series}>
                {#snippet children(view)}
                    {#if view.kind === "rule"}
                        <Chart.Rules cap={24} />
                    {:else}
                        <Chart.Bars />
                    {/if}
                {/snippet}
            </Chart.Series>
            <Chart.Axis axisId="x" class={styles.axis} />
            <Chart.Axis axisId="y" class={styles.axis} />
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Tooltip scope="axis" data-testid="tooltip" class={styles.tooltip} />
    </Chart.Root>
</figure>
