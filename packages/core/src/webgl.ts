// @fragiola/charts/webgl: the WebGL renderer, an opt-in entry like `@fragiola/charts/canvas` (decision 18).
// The main entry never imports it (tests/webgl/entry.test.ts), so an app that draws SVG or canvas
// never ships it.

export type { MarkStyle } from "./marks/mark-style.ts";
export {
    createMarksWebglPainter,
    type MarksWebglPainter,
    type MarksWebglPainterOptions,
    type MarksWebglPaintStats,
} from "./webgl/create-marks-webgl-painter.ts";
export {
    createWebglPainter,
    type WebglPainter,
    type WebglPainterAction,
    type WebglPainterActionMap,
    type WebglPainterGetMap,
    type WebglPainterOptions,
    type WebglPaintStats,
    type WebglUnsupported,
} from "./webgl/create-webgl-painter.ts";
export {
    type GeometryBatch,
    type StreamRange,
    type Tessellation,
    tessellateBuffers,
} from "./webgl/tessellate-buffers.ts";
export {
    type WebglCanvas,
    type WebglHost,
    webglHostOf,
} from "./webgl/webgl-host.ts";
export {
    encodeValues,
    splitValue,
} from "./webgl/webgl-programs.ts";
