// @fragiola/charts-svelte/webgl: the WebGL renderer's parts, an opt-in entry mirroring the core's
// `@fragiola/charts/webgl` (decision 18). The main and canvas entries never import it
// (tests/entries.test.ts).
export * from "@fragiola/charts/webgl";
export {
    type ChartMarksWebglProps,
    type ChartMarksWebglState,
    default as ChartMarksWebgl,
} from "./webgl/chart-marks-webgl.svelte";
export {
    type ChartWebglProps,
    type ChartWebglState,
    default as ChartWebgl,
} from "./webgl/chart-webgl.svelte";
