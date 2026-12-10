// @fragiola/charts-angular/webgl: the WebGL renderer's parts, an opt-in entry mirroring the core's
// `@fragiola/charts/webgl` (decision 18). The main and canvas entries never import it
// (tests/entries.test.ts).
export * from "@fragiola/charts/webgl";
export {
    ChartMarksWebgl,
    type ChartMarksWebglState,
} from "./webgl/chart-marks-webgl.ts";
export { ChartWebgl, type ChartWebglState } from "./webgl/chart-webgl.ts";
