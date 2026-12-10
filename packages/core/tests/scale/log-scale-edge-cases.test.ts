import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import {
    ChartValidationError,
    validateChart,
} from "../../src/model/validate-chart.ts";
import { createLogScale } from "../../src/scale/create-log-scale.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const log = (domain: readonly [number, number], base?: number) =>
    createLogScale({ domain, range: [0, 100], ...(base ? { base } : {}) });

describe("createLogScale: ticks for few and many decades", () => {
    it("one decade: 1, 2 and 5 times the powers", () => {
        expect(log([1, 10]).ticks(10)).toEqual([1, 2, 5, 10]);
        expect(log([0.1, 1]).ticks(10)).toEqual([0.1, 0.2, 0.5, 1]);
    });

    it("inside a decade: the 1-2-5 values it holds, or linear ticks when it holds fewer than two", () => {
        expect(log([1.5, 6]).ticks(10)).toEqual([2, 5]);
        // no power, no 2 or 5 times one: linear ticks, so the axis is never bare
        expect(log([6, 9]).ticks(3)).toEqual([6, 7, 8, 9]);
        expect(log([110, 190]).ticks(4)).toEqual([120, 140, 160, 180]);
        expect(log([2.5, 4.5]).ticks(4)).toEqual([2.5, 3, 3.5, 4, 4.5]);
    });

    it("a few decades: every power", () => {
        expect(log([1, 1e5]).ticks(5)).toEqual([1, 10, 100, 1000, 1e4, 1e5]);
    });

    it("many decades: every few powers, about the count asked", () => {
        const ticks = log([1e-12, 1e12]).ticks(6);
        expect(ticks).toEqual([1e-12, 1e-8, 1e-4, 1, 1e4, 1e8, 1e12]);
        const wide = log([1e-300, 1e300]).ticks(10);
        expect(wide.length).toBeGreaterThanOrEqual(6);
        expect(wide.length).toBeLessThanOrEqual(12);
        expect(wide.every((tick) => Number.isFinite(tick) && tick > 0)).toBe(
            true,
        );
    });

    it("the powers of ten are exact decimals", () => {
        const ticks = log([1e-7, 1e-3]).ticks(10);
        expect(ticks).toEqual([1e-7, 1e-6, 1e-5, 1e-4, 1e-3]);
        expect(ticks.map(String)).toEqual([
            "1e-7",
            "0.000001",
            "0.00001",
            "0.0001",
            "0.001",
        ]);
        expect(log([1e-5, 1e-4]).ticks(10).map(String)).toEqual([
            "0.00001",
            "0.00002",
            "0.00005",
            "0.0001",
        ]);
    });

    it("another base: its own powers", () => {
        expect(log([1, 64], 2).ticks(10)).toEqual([1, 2, 4, 8, 16, 32, 64]);
    });

    it("a descending domain: the same ticks, ascending", () => {
        expect(log([1000, 1]).ticks(10)).toEqual(log([1, 1000]).ticks(10));
        expect(log([1000, 1]).map(1000)).toBe(0);
        expect(log([1000, 1]).nice().domain).toEqual([1000, 1]);
    });

    it("a count that is zero or not a number: no tick", () => {
        expect(log([1, 100]).ticks(0)).toEqual([]);
        expect(log([1, 100]).ticks(Number.NaN)).toEqual([]);
    });
});

describe("createLogScale: degenerate domains", () => {
    it("a domain with no width: every value at the middle, one tick", () => {
        const flat = log([5, 5]);
        expect(flat.map(5)).toBe(50);
        expect(flat.ticks(10)).toEqual([5]);
        expect(log([3, 3]).ticks(10)).toEqual([3]);
        expect(log([-3, -3]).ticks(10)).toEqual([-3]);
        expect(flat.nice().domain).toEqual([1, 10]);
    });

    it("a domain that reaches zero or crosses it never throws: NaN and no tick", () => {
        for (const domain of [
            [0, 100],
            [-10, 100],
            [0, 0],
            [100, 0],
            [Number.NaN, 10],
            [1, Number.POSITIVE_INFINITY],
        ] as const) {
            const scale = log(domain);
            expect(() => scale.map(10)).not.toThrow();
            expect(() => scale.invert(50)).not.toThrow();
            expect(scale.ticks(10)).toEqual([]);
            expect(() => scale.nice()).not.toThrow();
            expect(scale.nice().ticks(10)).toEqual([]);
        }
    });

    it("a value the scale cannot place is NaN, on either sign of domain", () => {
        expect(log([1, 100]).map(0)).toBeNaN();
        expect(log([1, 100]).map(-1)).toBeNaN();
        expect(log([-100, -1]).map(0)).toBeNaN();
        expect(log([-100, -1]).map(1)).toBeNaN();
        expect(log([1, 100]).map(Number.NaN)).toBeNaN();
    });
});

describe("a log axis in a chart", () => {
    const document = (
        axis: Partial<ChartDocument["axes"][number]> = {},
        viewport?: ChartDocument["viewport"],
    ): ChartDocument => ({
        version: 1,
        axes: [
            { id: "x", dimension: "x", scale: "linear" },
            { id: "y", dimension: "y", scale: "log", ...axis },
        ],
        series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
        ...(viewport ? { viewport } : {}),
    });

    it("a stack on a log axis is a validation issue: its first layer would start at zero", () => {
        const base = document();
        expect(
            validateChart({
                ...base,
                series: [
                    {
                        id: "a",
                        kind: "bar",
                        xAxisId: "x",
                        yAxisId: "y",
                        stack: "s",
                    },
                    { id: "b", kind: "bar", xAxisId: "x", yAxisId: "y" },
                ],
            }),
        ).toEqual([
            { path: "/series/0/stack", message: "must not pile on a log axis" },
        ]);
    });

    it("a streamgraph's stack (silhouette, wiggle) on a log axis is refused too", () => {
        for (const stackOffset of ["silhouette", "wiggle"] as const) {
            const base = document({ stackOffset });
            expect(
                validateChart({
                    ...base,
                    series: [
                        {
                            id: "a",
                            kind: "area",
                            xAxisId: "x",
                            yAxisId: "y",
                            stack: "s",
                        },
                    ],
                }),
            ).toEqual([
                {
                    path: "/series/0/stack",
                    message: "must not pile on a log axis",
                },
            ]);
        }
    });

    it("bars in the unnamed stack (barMode: stacked) on a log axis are refused like a named stack", () => {
        const bars = (
            barMode: "stacked" | "grouped",
            swapped = false,
        ): ChartDocument => ({
            version: 1,
            axes: [
                {
                    id: "c",
                    dimension: swapped ? "y" : "x",
                    scale: "band",
                    categories: ["a", "b"],
                    barMode,
                },
                { id: "v", dimension: swapped ? "x" : "y", scale: "log" },
            ],
            series: ["a", "b"].map((id) => ({
                id,
                kind: "bar" as const,
                xAxisId: swapped ? "v" : "c",
                yAxisId: swapped ? "c" : "v",
            })),
        });
        // said once, on the band axis' barMode
        expect(validateChart(bars("stacked"))).toEqual([
            {
                path: "/axes/0/barMode",
                message: "must not stack bars on a log axis",
            },
        ]);
        // horizontal bars: the value axis is x
        expect(validateChart(bars("stacked", true))).toEqual([
            {
                path: "/axes/0/barMode",
                message: "must not stack bars on a log axis",
            },
        ]);
        expect(validateChart(bars("grouped"))).toEqual([]);
        expect(validateChart(bars("grouped", true))).toEqual([]);
        // by command: the edit that would stack them is refused, naming its field
        const model = createChartModel(bars("grouped"));
        expect(
            model.check("axis.set", { axisId: "c", barMode: "stacked" }),
        ).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/barMode" },
        });
        const linear = createChartModel({
            ...bars("stacked"),
            axes: [
                bars("stacked").axes[0] as ChartDocument["axes"][number],
                { id: "v", dimension: "y", scale: "linear" },
            ],
        });
        expect(
            linear.check("axis.set", { axisId: "v", scale: "log" }),
        ).toMatchObject({
            ok: false,
            error: {
                code: "refused",
                issues: [{ path: "/axes/0/barMode" }],
            },
        });
    });

    it("an extent that reaches zero is a validation issue with its path, not a throw", () => {
        expect(validateChart(document({ extent: [0, 100] }))).toEqual([
            {
                path: "/axes/1/extent",
                message: "must not reach zero on a log axis",
            },
        ]);
        expect(validateChart(document({ extent: [-5, 100] }))).toHaveLength(1);
        expect(validateChart(document({ extent: [1, 100] }))).toEqual([]);
        // all negative: the scale mirrors
        expect(validateChart(document({ extent: [-100, -1] }))).toEqual([]);
        // the same extent on a linear axis is fine
        expect(
            validateChart({
                ...document(),
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    {
                        id: "y",
                        dimension: "y",
                        scale: "linear",
                        extent: [0, 9],
                    },
                ],
            }),
        ).toEqual([]);
        expect(() => createChartModel(document({ extent: [0, 100] }))).toThrow(
            ChartValidationError,
        );
    });

    it("a viewport that reaches zero is an issue in the document and a refusal as a command", () => {
        expect(validateChart(document({}, { y: [0, 10] }))).toEqual([
            {
                path: "/viewport/y",
                message: "must not reach zero on a log axis",
            },
        ]);
        const model = createChartModel(document({ extent: [1, 1000] }));
        const refused = model.run("viewport.zoom", {
            axisId: "y",
            domain: [-5, 10],
        });
        // moved inside the extent first: [1, 16] is fine
        expect(refused.ok && refused.value.domain).toEqual([1, 16]);
        const free = createChartModel(document());
        const zero = free.run("viewport.zoom", {
            axisId: "y",
            domain: [0, 10],
        });
        expect(!zero.ok && zero.error).toMatchObject({
            code: "refused",
            path: "/domain",
        });
    });

    it("zooms by ratios: the value under the pointer keeps its place", () => {
        const model = createChartModel(document({ extent: [1, 10_000] }));
        const result = model.run("viewport.zoom", {
            axisId: "y",
            factor: 0.5,
            around: 100,
        });
        expect(result.ok && result.value.domain?.[0]).toBeCloseTo(10);
        expect(result.ok && result.value.domain?.[1]).toBeCloseTo(1000);
    });

    it("draws data with zeros and negative values: they are gaps, the axis is the positive ones'", () => {
        const data = createChartData();
        const model = createChartModel(document(), {
            extentOf: dataExtentOf(data),
        });
        data.set("a", {
            x: new Float64Array([0, 1, 2, 3, 4]),
            y: new Float64Array([10, 0, 1000, -4, 100]),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({
            insets: { top: 0, bottom: 0, start: 0, end: 0 },
        });
        engine.adapter.attach(fakeElement());
        const view = engine.get("view");
        expect(view.axisBy.y?.domain).toEqual([10, 1000]);
        expect(view.axisBy.y?.ticks.map((tick) => tick.value)).toEqual([
            10, 20, 50, 100, 200, 500, 1000,
        ]);
        const series = view.series[0];
        // the values the axis cannot place break the line
        expect(series?.line).toBe("M0,400M500,0M1000,200");
        expect(series?.points[3]).toBeNaN();
        expect(series?.points[7]).toBeNaN();
    });

    it("data with nothing a log axis can place: the default decade, no throw", () => {
        const data = createChartData();
        const model = createChartModel(document(), {
            extentOf: dataExtentOf(data),
        });
        data.set("a", {
            x: new Float64Array([0, 1]),
            y: new Float64Array([0, -1]),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        expect(engine.get("view").axisBy.y?.domain).toEqual([1, 10]);
        expect(engine.get("view").series[0]?.line).toBe("");
    });
});
