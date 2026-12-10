<script lang="ts">
    import { type CsvColumn, useChartExport } from "@fragiola/charts-svelte/export";
    import { backgroundOf, download } from "../_kit/download";
    import { styles } from "./styles";

    // The three buttons: inside the root, where `useChartExport` finds the chart. The exports
    // return a string or a `Blob`; saving it is the app's (`_kit/download.ts`).

    const exports = useChartExport();

    /** The CSV's headers: the app's words for its columns. */
    const header = (column: CsvColumn) =>
        column.seriesId === undefined ? "Week" : column.seriesId;

    const saveSvg = async () =>
        download(await exports.svg(), "visits.svg", "image/svg+xml");
    const savePng = async (event: MouseEvent) => {
        const background = backgroundOf(event.currentTarget as Element);
        const png = await exports.png({
            pixelRatio: 2,
            ...(background ? { background } : {}),
        });
        download(png, "visits.png");
    };
    const saveCsv = () =>
        download(exports.csv({ header }), "visits.csv", "text/csv");
</script>

<div class={styles.toolbar}>
    <button type="button" class={styles.button} onclick={saveSvg}>SVG</button>
    <button type="button" class={styles.button} onclick={savePng}>PNG</button>
    <button type="button" class={styles.button} onclick={saveCsv}>CSV</button>
</div>
