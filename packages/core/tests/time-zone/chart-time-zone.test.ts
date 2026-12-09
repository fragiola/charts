// The chart's time zone: a document field (an IANA name), the host's zone when absent, read by
// the time axes. The tests run with TZ=America/New_York (vitest.config.ts).
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { validateChart } from "../../src/model/validate-chart.ts";
import { chartSchema } from "../../src/schema/chart-schema.ts";
import { validateSchema } from "../../src/schema/validate-schema.ts";
import { isTimeZone } from "../../src/time-zone/is-time-zone.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const HOUR = 3_600_000;
/** Three days around New York's spring change (2026-03-08), from midnight UTC. */
const START = Date.UTC(2026, 2, 7);
const END = Date.UTC(2026, 2, 10);

const chart = (
    timeZone?: string,
    axis: Partial<ChartDocument["axes"][number]> = {},
): ChartDocument => ({
    version: 1,
    ...(timeZone !== undefined ? { timeZone } : {}),
    axes: [
        { id: "x", dimension: "x", scale: "time", tickCount: 3, ...axis },
        { id: "y", dimension: "y", scale: "linear" },
    ],
    series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
});

function ticksOf(document: ChartDocument): number[] {
    const data = createChartData();
    data.set("a", { x: [START, END], y: [1, 2] });
    const model = createChartModel(document);
    const engine = createChartEngine({
        model,
        data,
        host: createFakeHost().host,
    });
    engine.adapter.attach(fakeElement());
    const axis = engine.get("view").axisBy.x;
    expect(axis?.interval).toEqual({ unit: "day", step: 1 });
    return axis?.ticks.map((tick) => tick.value) ?? [];
}

describe("the document's timeZone", () => {
    it("is where the time axes put midnight", () => {
        expect(ticksOf(chart("UTC"))).toEqual([
            START,
            START + 24 * HOUR,
            START + 48 * HOUR,
            END,
        ]);
        // São Paulo is three hours behind UTC, all year
        expect(ticksOf(chart("America/Sao_Paulo"))).toEqual([
            START + 3 * HOUR,
            START + 27 * HOUR,
            START + 51 * HOUR,
        ]);
        // New York: five hours behind, four after the clocks go forward on the 8th
        expect(ticksOf(chart("America/New_York"))).toEqual([
            START + 5 * HOUR,
            START + 29 * HOUR,
            START + 52 * HOUR,
        ]);
    });

    it("is the host's zone when the document has none", () => {
        expect(ticksOf(chart())).toEqual(ticksOf(chart("America/New_York")));
        expect(ticksOf(chart("local"))).toEqual(ticksOf(chart()));
        expect(createChartModel(chart()).get("time-zone")).toBe(
            "America/New_York",
        );
        expect(createChartModel(chart("Asia/Tokyo")).get("time-zone")).toBe(
            "Asia/Tokyo",
        );
    });

    it("gives way to an axis' own zone", () => {
        expect(
            ticksOf(chart("America/Sao_Paulo", { timeZone: "UTC" })),
        ).toEqual(ticksOf(chart("UTC")));
    });

    it("stays as it was in a round trip: absent is not written back", () => {
        const absent = createChartModel(chart()).get("chart-json");
        expect("timeZone" in absent).toBe(false);
        expect(createChartModel(absent).get("chart-json")).toEqual(absent);
        const named = createChartModel(chart("Asia/Tokyo")).get("chart-json");
        expect(named.timeZone).toBe("Asia/Tokyo");
        expect(createChartModel(named).get("chart-json")).toEqual(named);
        expect(validateSchema(chartSchema, named)).toEqual([]);
    });

    it("must name a zone the runtime knows: a validation issue, never a throw", () => {
        expect(validateChart(chart("Mars/Olympus"))).toEqual([
            { path: "/timeZone", message: "names no time zone" },
        ]);
        expect(
            validateChart(chart("UTC", { timeZone: "Europe/Atlantis" })),
        ).toEqual([
            { path: "/axes/0/timeZone", message: "names no time zone" },
        ]);
        expect(validateChart({ ...chart(), timeZone: "" })).toHaveLength(1);
        expect(validateChart({ ...chart(), timeZone: 3 })).toHaveLength(1);
        expect(validateChart(chart("Europe/Lisbon"))).toEqual([]);
        expect(() => createChartModel(chart("Mars/Olympus"))).toThrow(
            /\/timeZone names no time zone/,
        );
    });
});

describe("isTimeZone", () => {
    it("knows UTC, local and IANA names", () => {
        expect(isTimeZone("UTC")).toBe(true);
        expect(isTimeZone("local")).toBe(true);
        expect(isTimeZone("America/Sao_Paulo")).toBe(true);
        expect(isTimeZone("Nowhere/Land")).toBe(false);
        expect(isTimeZone("")).toBe(false);
        // asked twice: the answer is kept
        expect(isTimeZone("Nowhere/Land")).toBe(false);
    });
});

describe("an axis' tickCount", () => {
    it("replaces the density from the plot's pixels", () => {
        const data = createChartData();
        data.set("a", { x: [0, 100], y: [0, 100] });
        const view = (tickCount?: number) => {
            const model = createChartModel({
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    {
                        id: "y",
                        dimension: "y",
                        scale: "linear",
                        ...(tickCount !== undefined ? { tickCount } : {}),
                    },
                ],
                series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
            });
            const engine = createChartEngine({
                model,
                data,
                host: createFakeHost().host,
            });
            engine.adapter.attach(fakeElement());
            return engine.get("view");
        };
        // 1000 × 400: about a tick per 80 px along x and per 40 px along y
        expect(view().axisBy.x?.ticks).toHaveLength(11);
        expect(view().axisBy.y?.ticks).toHaveLength(11);
        expect(view(4).axisBy.y?.ticks.map((tick) => tick.value)).toEqual([
            0, 20, 40, 60, 80, 100,
        ]);
        expect(view(1).axisBy.y?.ticks.map((tick) => tick.value)).toEqual([
            0, 100,
        ]);
    });
});
