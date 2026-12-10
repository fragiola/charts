import { defineConfig } from "tsdown";

export default defineConfig({
    // the main entry and one entry per opt-in subpath (`@fragiola/charts-react/<subpath>`): the main entry never
    // imports one (tests/canvas-entry.test.ts and its siblings)
    entry: {
        index: "src/index.ts",
        canvas: "src/canvas.ts",
        webgl: "src/webgl.ts",
        worker: "src/worker.ts",
        format: "src/format.ts",
        export: "src/export.ts",
    },
    format: "esm",
    platform: "browser",
    dts: true,
    sourcemap: true,
    clean: true,
    // the declarations are built from src only: tsconfig.json also takes in the tests and the
    // configs, which import the repo's scripts/ and the datasets
    tsconfig: "tsconfig.build.json",
});
