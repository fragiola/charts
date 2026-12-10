<!--
    The charts of tests/annotations.test.ts: a line over explicit extents with the app's
    `annotations`, drawn bare (`scene: "bare"`) or with the app's label and a kind
    (`scene: "labelled"`), its chart handed to the test through `capture`.
-->
<script lang="ts">
    import {
        type Annotation,
        Chart,
        type ChartAnnotationState,
        type ChartContextValue,
        type ChartData,
        type ChartDocument,
        type Size,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { fakeHost } from "./chart.js";

    let {
        scene,
        document,
        data,
        annotations,
        seen = [],
        initialSize,
        capture,
    }: {
        scene: "bare" | "labelled";
        document: ChartDocument;
        data: ChartData;
        annotations: readonly Annotation[];
        seen?: ChartAnnotationState[];
        initialSize?: Size | undefined;
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root {document} {data} {annotations} {host} {initialSize}>
    <Chart.Plot>
        {#if scene === "bare"}
            <Chart.Annotations />
        {:else}
            <Chart.Annotations kind="line">
                {#snippet children(annotation)}
                    <g>
                        <Chart.Annotation
                            {annotation}
                            class={(state) => (
                                seen.push(state),
                                `note-${state.annotation.annotationId}`
                            )}
                        />
                        <text x={annotation.label.x} y={annotation.label.y}
                            >{annotation.annotationId}</text
                        >
                    </g>
                {/snippet}
            </Chart.Annotations>
        {/if}
    </Chart.Plot>
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
