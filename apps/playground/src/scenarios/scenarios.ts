// The scenario manifest: every scenario folder (`./<id>/<id>.tsx`) is listed here, and nothing
// else (tests/playground-manifest.test.ts). A scenario is served at `/<id>`.
import type { ChartDocument } from "@fragiola/charts-react";
import type { ComponentType } from "react";

/** What a scenario's module exports: its page, and the documents the page mounts. */
export interface ScenarioModule {
    readonly default: ComponentType;
    /** every chart document the page mounts, in any of its states; none for a harness page */
    readonly DOCUMENTS: readonly ChartDocument[];
}

export interface Scenario {
    /** the folder and the route: `/<id>` */
    readonly id: string;
    readonly title: string;
    /** the question of docs/plan.md it answers (Q1–Q8), or none for a harness page */
    readonly question?: string;
    /** a harness page: served, never listed in the sidebar */
    readonly hidden?: boolean;
    readonly load: () => Promise<ScenarioModule>;
}

export const SCENARIOS: readonly Scenario[] = [
    {
        id: "line-1m",
        title: "Lines, 3 × 1 M points",
        question: "Q1",
        load: () => import("./line-1m/line-1m.tsx"),
    },
    {
        id: "line-1m-area",
        title: "Areas, 3 × 1 M points",
        question: "Q1",
        load: () => import("./line-1m-area/line-1m-area.tsx"),
    },
    {
        id: "bars-composition",
        title: "Bars composed with Tailwind",
        question: "Q6",
        load: () => import("./bars-composition/bars-composition.tsx"),
    },
    {
        id: "great-defaults",
        title: "Line, bars and scatter from rows, nothing configured",
        question: "Q6",
        load: () => import("./great-defaults/great-defaults.tsx"),
    },
    {
        id: "custom-render",
        title: "A re-composed line chart",
        question: "Q6",
        load: () => import("./custom-render/custom-render.tsx"),
    },
    {
        id: "scatter-300k",
        title: "Scatter, 300 k points on canvas",
        question: "Q2",
        load: () => import("./scatter-300k/scatter-300k.tsx"),
    },
    {
        id: "line-1m-canvas",
        title: "Lines on canvas, 3 × 1 M points",
        question: "Q2",
        load: () => import("./line-1m-canvas/line-1m-canvas.tsx"),
    },
    {
        id: "scatter-1m",
        title: "Scatter, 1 M points on canvas",
        question: "Q7",
        load: () => import("./scatter-1m/scatter-1m.tsx"),
    },
    {
        id: "scatter-1m-worker",
        title: "Scatter, 1 M points painted in a worker",
        question: "Q7",
        load: () => import("./scatter-1m-worker/scatter-1m-worker.tsx"),
    },
    {
        id: "scatter-5m",
        title: "Scatter, 5 M points with WebGL",
        question: "Q7",
        load: () => import("./scatter-5m/scatter-5m.tsx"),
    },
    {
        id: "scatter-10m",
        title: "Scatter, 10 M points with WebGL",
        question: "Q7",
        load: () => import("./scatter-10m/scatter-10m.tsx"),
    },
    {
        id: "line-10m",
        title: "Lines, 10 × 1 M points",
        question: "Q7",
        load: () => import("./line-10m/line-10m.tsx"),
    },
    {
        id: "hybrid-alignment",
        title: "Canvas and SVG aligned",
        question: "Q3",
        load: () => import("./hybrid-alignment/hybrid-alignment.tsx"),
    },
    {
        id: "geometry-alignment",
        title: "Stacks, curves and bars, canvas and SVG aligned",
        question: "Q3",
        load: () => import("./geometry-alignment/geometry-alignment.tsx"),
    },
    {
        id: "a11y-line",
        title: "Keyboard and screen readers, SVG",
        question: "Q4",
        load: () => import("./a11y-line/a11y-line.tsx"),
    },
    {
        id: "a11y-scatter",
        title: "Keyboard and screen readers, canvas",
        question: "Q4",
        load: () => import("./a11y-scatter/a11y-scatter.tsx"),
    },
    {
        id: "synced-charts",
        title: "Three synced charts",
        question: "Q5",
        load: () => import("./synced-charts/synced-charts.tsx"),
    },
    {
        id: "url-state",
        title: "Interaction state in the URL",
        question: "Q5",
        load: () => import("./url-state/url-state.tsx"),
    },
    {
        id: "undo",
        title: "Undo and redo",
        question: "Q5",
        load: () => import("./undo/undo.tsx"),
    },
    {
        id: "ai-driven",
        title: "Driven by tool calls",
        question: "Q5",
        load: () => import("./ai-driven/ai-driven.tsx"),
    },
    {
        id: "cross-filter",
        title: "A brush filtering a table and bars",
        question: "Q5",
        load: () => import("./cross-filter/cross-filter.tsx"),
    },
    {
        id: "live-feed",
        title: "A live feed: append, follow, 1 M points",
        question: "Q5",
        load: () => import("./live-feed/live-feed.tsx"),
    },
    {
        id: "contract-bare",
        title: "Contract: bare parts",
        hidden: true,
        load: () => import("./contract-bare/contract-bare.tsx"),
    },
    {
        id: "pipeline-shapes",
        title: "Render pipeline: every shape kind",
        hidden: true,
        load: () => import("./pipeline-shapes/pipeline-shapes.tsx"),
    },
    {
        id: "bars-volume",
        title: "Harness: bars at volume",
        hidden: true,
        load: () => import("./bars-volume/bars-volume.tsx"),
    },
    {
        id: "export-renderers",
        title: "Harness: PNG export per renderer",
        hidden: true,
        load: () => import("./export-renderers/export-renderers.tsx"),
    },
    {
        id: "perf-placeholder",
        title: "Harness placeholder",
        hidden: true,
        load: () => import("./perf-placeholder/perf-placeholder.tsx"),
    },
];
