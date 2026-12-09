// @fragiola/charts-react/webgl: the WebGL renderer's part, an opt-in entry mirroring the core's
// `@fragiola/charts/webgl` (decision 18). The main and canvas entries never import it
// (tests/webgl-entry.test.ts).
export * from "@fragiola/charts/webgl";
export {
    ChartMarksWebgl,
    type ChartMarksWebglProps,
    type ChartMarksWebglState,
} from "./webgl/chart-marks-webgl.tsx";
export {
    ChartWebgl,
    type ChartWebglProps,
    type ChartWebglState,
} from "./webgl/chart-webgl.tsx";
