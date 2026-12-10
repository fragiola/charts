// `pnpm size`: the built size of the packages' entries (from their sources) beside the charting
// libraries they are compared with, each bundled the same way (Vite's library build, minified, ES
// module, React and React DOM left external), then gzipped. A report only
// (docs/reports/data/size.json): nothing here is a budget or a limit, nothing is asserted
// (Fragiola architecture/size-and-performance.md).
//
// The comparison libraries are the perf app's (`apps/perf/package.json`): they are resolved from
// there, and so is Vite. A library the perf app does not install is left out of the report.
import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { cpus, platform, release } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { withSourceCondition } from "./source-condition.ts";

const root = join(import.meta.dirname, "..");
const baseline = join(root, "apps", "perf");
const dataDir = join(root, "docs", "reports", "data");
const fromBaseline = createRequire(join(baseline, "package.json"));

interface Subject {
    /** the report's name */
    readonly name: string;
    /** what it is, in a few words */
    readonly what: string;
    /** the entry's source: imports resolved from `dir` */
    readonly source: string;
    /** where the entry file is written (its imports resolve from there) */
    readonly dir: string;
    /** the comparison libraries it needs: skipped when one is not installed */
    readonly needs?: readonly string[];
}

const core = (path: string) => JSON.stringify(join(root, "packages", path));

// Each entry keeps what it imports alive (`globalThis` holds it), so nothing is shaken away that
// an app using it would keep.
const SUBJECTS: readonly Subject[] = [
    {
        name: "@fragiola/charts",
        what: "the core's main entry, everything it exports",
        source: `import * as chart from ${core("core/src/index.ts")}; globalThis.keep = chart;`,
        dir: baseline,
    },
    {
        name: "@fragiola/charts (a line chart's use)",
        what: "the core as a line chart uses it: model, data store, engine",
        source: `import { createChartModel, createChartData, createChartEngine, dataExtentOf } from ${core("core/src/index.ts")}; globalThis.keep = { createChartModel, createChartData, createChartEngine, dataExtentOf };`,
        dir: baseline,
    },
    {
        name: "@fragiola/charts/canvas",
        what: "the canvas entry alone (opt-in)",
        source: `import * as canvas from ${core("core/src/canvas.ts")}; globalThis.keep = canvas;`,
        dir: baseline,
    },
    {
        name: "@fragiola/charts/webgl",
        what: "the WebGL entry alone (opt-in): the series painter and the marks painter",
        source: `import * as webgl from ${core("core/src/webgl.ts")}; globalThis.keep = webgl;`,
        dir: baseline,
    },
    {
        name: "@fragiola/charts/worker",
        what: "the worker entry alone (opt-in): the page side and the worker side",
        source: `import * as worker from ${core("core/src/worker.ts")}; globalThis.keep = worker;`,
        dir: baseline,
    },
    {
        name: "@fragiola/charts/worker (worker side)",
        what: "what the worker script ships: `serveWorkerPainter`",
        source: `import { serveWorkerPainter } from ${core("core/src/worker.ts")}; globalThis.keep = serveWorkerPainter;`,
        dir: baseline,
    },
    {
        name: "@fragiola/charts/format",
        what: "the format entry alone (opt-in): tick, tooltip and table formats through `Intl`",
        source: `import * as format from ${core("core/src/format.ts")}; globalThis.keep = format;`,
        dir: baseline,
    },
    {
        name: "@fragiola/charts/export",
        what: "the export entry alone (opt-in): SVG, PNG and CSV",
        source: `import * as exports from ${core("core/src/export.ts")}; globalThis.keep = exports;`,
        dir: baseline,
    },
    {
        name: "@fragiola/charts-react",
        what: "the React adapter with the core it re-exports",
        source: `import * as chart from ${core("react/src/index.ts")}; globalThis.keep = chart;`,
        dir: join(root, "packages", "react"),
    },
    {
        name: "@fragiola/charts-react + canvas",
        what: "the React adapter and its canvas entry",
        source: `import * as chart from ${core("react/src/index.ts")}; import * as canvas from ${core("react/src/canvas.ts")}; globalThis.keep = { chart, canvas };`,
        dir: join(root, "packages", "react"),
    },
    {
        name: "@fragiola/charts-react + webgl",
        what: "the React adapter and its WebGL entry",
        source: `import * as chart from ${core("react/src/index.ts")}; import * as webgl from ${core("react/src/webgl.ts")}; globalThis.keep = { chart, webgl };`,
        dir: join(root, "packages", "react"),
    },
    {
        name: "@fragiola/charts-react + worker",
        what: "the React adapter and its worker entry (page side)",
        source: `import * as chart from ${core("react/src/index.ts")}; import * as worker from ${core("react/src/worker.ts")}; globalThis.keep = { chart, worker };`,
        dir: join(root, "packages", "react"),
    },
    {
        name: "@fragiola/charts-react + format",
        what: "the React adapter and its format entry: `chartFormat`, `ChartAxisTickLabels`",
        source: `import * as chart from ${core("react/src/index.ts")}; import * as format from ${core("react/src/format.ts")}; globalThis.keep = { chart, format };`,
        dir: join(root, "packages", "react"),
    },
    {
        name: "@fragiola/charts-react + export",
        what: "the React adapter and its export entry: `useChartExport`",
        source: `import * as chart from ${core("react/src/index.ts")}; import * as exports from ${core("react/src/export.ts")}; globalThis.keep = { chart, exports };`,
        dir: join(root, "packages", "react"),
    },
    {
        name: "@fragiola/charts-react, every entry",
        what: "the React adapter with every entry: canvas, WebGL, worker, format, export",
        source: `import * as chart from ${core("react/src/index.ts")}; import * as canvas from ${core("react/src/canvas.ts")}; import * as webgl from ${core("react/src/webgl.ts")}; import * as worker from ${core("react/src/worker.ts")}; import * as format from ${core("react/src/format.ts")}; import * as exports from ${core("react/src/export.ts")}; globalThis.keep = { chart, canvas, webgl, worker, format, exports };`,
        dir: join(root, "packages", "react"),
    },
    {
        name: "echarts (full)",
        what: '`import * as echarts from "echarts"`',
        source: `import * as echarts from "echarts"; globalThis.keep = echarts;`,
        dir: baseline,
        needs: ["echarts"],
    },
    {
        name: "echarts (tree-shaken line chart)",
        what: "echarts/core with the line and scatter charts, grid, tooltip, data zoom, canvas renderer",
        source: `
            import * as echarts from "echarts/core";
            import { LineChart, ScatterChart } from "echarts/charts";
            import { GridComponent, TooltipComponent, DataZoomComponent, DatasetComponent } from "echarts/components";
            import { CanvasRenderer } from "echarts/renderers";
            echarts.use([LineChart, ScatterChart, GridComponent, TooltipComponent, DataZoomComponent, DatasetComponent, CanvasRenderer]);
            globalThis.keep = echarts;`,
        dir: baseline,
        needs: ["echarts"],
    },
    {
        name: "echarts + echarts-gl (scatterGL)",
        what: "echarts/core with scatterGL from echarts-gl/charts, grid, tooltip, data zoom, canvas renderer",
        source: `
            import * as echarts from "echarts/core";
            import { ScatterGLChart } from "echarts-gl/charts";
            import { GridComponent, TooltipComponent, DataZoomComponent } from "echarts/components";
            import { CanvasRenderer } from "echarts/renderers";
            echarts.use([ScatterGLChart, GridComponent, TooltipComponent, DataZoomComponent, CanvasRenderer]);
            globalThis.keep = echarts;`,
        dir: baseline,
        needs: ["echarts", "echarts-gl"],
    },
    {
        name: "echarts-gl (full)",
        what: '`import "echarts-gl"` on top of `import * as echarts from "echarts"`',
        source: `import * as echarts from "echarts"; import "echarts-gl"; globalThis.keep = echarts;`,
        dir: baseline,
        needs: ["echarts", "echarts-gl"],
    },
    {
        name: "uplot",
        what: "the whole library (it has no subpaths)",
        source: `import uPlot from "uplot"; globalThis.keep = uPlot;`,
        dir: baseline,
        needs: ["uplot"],
    },
    {
        name: "recharts (line chart)",
        what: "LineChart, Line, axes, grid, tooltip, Brush, ResponsiveContainer",
        source: `import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Brush, ResponsiveContainer } from "recharts"; globalThis.keep = { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Brush, ResponsiveContainer };`,
        dir: baseline,
        needs: ["recharts"],
    },
];

const EXTERNAL = [/^react($|\/)/, /^react-dom($|\/)/];

function versionOf(name: string): string | undefined {
    try {
        const path = fromBaseline.resolve(`${name}/package.json`);
        return JSON.parse(readFileSync(path, "utf8")).version;
    } catch {
        return undefined;
    }
}

async function main() {
    const vite = (await import(
        pathToFileURL(fromBaseline.resolve("vite")).href
    )) as {
        build(config: Record<string, unknown>): Promise<unknown>;
        defaultClientConditions: readonly string[];
    };
    const results = [];
    for (const subject of SUBJECTS) {
        const missing = (subject.needs ?? []).filter(
            (name) => versionOf(name) === undefined,
        );
        if (missing.length > 0) {
            console.log(
                `${subject.name.padEnd(36)} skipped (${missing.join(", ")} not installed)`,
            );
            continue;
        }
        // the entry sits in a hidden folder of `dir`, so its bare imports resolve from there
        const workDir = mkdtempSync(join(subject.dir, ".size-"));
        try {
            const entry = join(workDir, "entry.js");
            writeFileSync(entry, subject.source);
            const output = await vite.build({
                configFile: false,
                logLevel: "silent",
                root: workDir,
                // the adapter's import of the core from its sources: no package built first
                resolve: {
                    conditions: withSourceCondition(
                        vite.defaultClientConditions,
                    ),
                },
                build: {
                    outDir: join(workDir, "dist"),
                    write: false,
                    minify: true,
                    lib: { entry, formats: ["es"], fileName: "entry" },
                    rolldownOptions: { external: EXTERNAL },
                },
            });
            const outputs = (Array.isArray(output) ? output : [output]) as {
                output: { type: string; code?: string }[];
            }[];
            const code = outputs
                .flatMap((result) => result.output)
                .filter((chunk) => chunk.type === "chunk")
                .map((chunk) => chunk.code ?? "")
                .join("\n");
            const minified = Buffer.byteLength(code);
            const gzipped = gzipSync(code, { level: 9 }).byteLength;
            results.push({
                name: subject.name,
                what: subject.what,
                minifiedBytes: minified,
                gzippedBytes: gzipped,
            });
            console.log(
                `${subject.name.padEnd(36)} ${(minified / 1024).toFixed(1).padStart(8)} KB min ${(gzipped / 1024).toFixed(1).padStart(7)} KB gzip`,
            );
        } finally {
            rmSync(workDir, { recursive: true, force: true });
        }
    }
    const report = {
        date: new Date().toISOString(),
        machine: {
            cpu: cpus()[0]?.model ?? "unknown",
            os: `${platform()} ${release()}`,
            node: process.version,
        },
        bundler: `vite ${versionOf("vite")} (library build, ES module, minified; react and react-dom external), gzip level 9`,
        versions: {
            echarts: versionOf("echarts"),
            "echarts-gl": versionOf("echarts-gl"),
            uplot: versionOf("uplot"),
            recharts: versionOf("recharts"),
        },
        results,
    };
    mkdirSync(dataDir, { recursive: true });
    const path = join(dataDir, "size.json");
    writeFileSync(path, `${JSON.stringify(report, null, 4)}\n`);
    console.log(`\nwritten: ${path}`);
}

await main();
