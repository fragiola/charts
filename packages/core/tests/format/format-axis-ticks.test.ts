import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createDataTable } from "../../src/data/create-data-table.ts";
import type { ChartSpec } from "../../src/defaults/chart-spec.ts";
import { fillChartData } from "../../src/defaults/fill-chart-data.ts";
import { inferChart } from "../../src/defaults/infer-chart.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { formatAxisTicks } from "../../src/format/format-axis-ticks.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const plain = (text: string) => text.replace(/[  ]/g, " ");

/** The view of an inferred chart on the fake element (1000 × 400, no insets). */
function chart(spec: ChartSpec, rows: readonly object[]) {
    const table = createDataTable(rows);
    const data = createChartData();
    fillChartData(data, spec, table);
    const model = createChartModel(inferChart(spec, table));
    const engine = createChartEngine({
        model,
        data,
        host: createFakeHost().host,
    });
    engine.adapter.setLayout({
        insets: { top: 0, bottom: 0, start: 0, end: 0 },
        direction: "ltr",
    });
    engine.adapter.attach(fakeElement());
    return { model, view: engine.get("view") };
}

describe("formatAxisTicks: the labels of any axis of a chart with nothing configured", () => {
    it("a time axis in the chart's zone, a linear axis at the precision of its step", () => {
        const { model, view } = chart(
            {
                series: [{ kind: "line", x: "day", y: "rate" }],
                timeZone: "America/Sao_Paulo",
                x: { tickCount: 8 },
            },
            [
                { day: new Date(Date.UTC(2026, 0, 30, 3)), rate: 0.5 },
                { day: new Date(Date.UTC(2026, 1, 3, 3)), rate: 2.5 },
            ],
        );
        const timeZone = model.get("time-zone");
        expect(timeZone).toBe("America/Sao_Paulo");
        const x = view.axisBy.x;
        const y = view.axisBy.y;
        if (!x || !y) throw new Error("no axes");
        const labels = formatAxisTicks(x, { locale: "pt-BR", timeZone });
        // four days in about eight ticks: one every twelve hours, the day said where it changes
        expect(x.interval).toEqual({ unit: "hour", step: 12 });
        expect(labels.map((label) => label.lines.map(plain))).toEqual([
            ["0:00", "30 de jan."],
            ["12:00"],
            ["0:00", "31 de jan."],
            ["12:00"],
            ["0:00", "1 de fev."],
            ["12:00"],
            ["0:00", "2 de fev."],
            ["12:00"],
            ["0:00", "3 de fev."],
        ]);
        expect(labels.map((label) => label.position)).toEqual(
            x.ticks.map((tick) => tick.position),
        );
        expect(
            formatAxisTicks(y, { locale: "pt-BR" }).map((label) => label.lines),
        ).toEqual([
            ["0,4"],
            ["0,6"],
            ["0,8"],
            ["1,0"],
            ["1,2"],
            ["1,4"],
            ["1,6"],
            ["1,8"],
            ["2,0"],
            ["2,2"],
            ["2,4"],
            ["2,6"],
        ]);
    });

    it("a time axis is labelled on its own wall clock when no zone is given", () => {
        // found in review: the labels were the host's clock (New York here) on ticks placed on
        // the chart's, so Tokyo's midnights read as the morning before
        const rows = [
            { day: new Date(Date.UTC(2026, 0, 30, 15)), rate: 0.5 },
            { day: new Date(Date.UTC(2026, 1, 3, 15)), rate: 2.5 },
        ];
        const spec: ChartSpec = {
            series: [{ kind: "line", x: "day", y: "rate" }],
            timeZone: "Asia/Tokyo",
            x: { tickCount: 4 },
        };
        const x = chart(spec, rows).view.axisBy.x;
        if (!x) throw new Error("no axis");
        expect(x.interval).toEqual({ unit: "day", step: 1 });
        const days = (options: { timeZone?: string }) =>
            formatAxisTicks(x, { locale: "en-US", ...options }).map(
                (label) => label.lines[0],
            );
        expect(days({})).toEqual(["31", "1", "2", "3", "4"]);
        expect(days({})).toEqual(days({ timeZone: "Asia/Tokyo" }));
        // a zone given is the zone written in
        expect(days({ timeZone: "UTC" })).toEqual(["30", "31", "1", "2", "3"]);
        // and the axis' own zone, when it has one, not the chart's
        const own = chart(
            { ...spec, x: { tickCount: 4, timeZone: "UTC" } },
            rows,
        ).view.axisBy.x;
        if (!own) throw new Error("no axis");
        expect(
            formatAxisTicks(own, { locale: "en-US" }).map(
                (label) => label.lines[0],
            ),
        ).toEqual(["31", "1", "2", "3"]);
    });

    it("a band axis' categories, and a value axis shortened", () => {
        const { model, view } = chart(
            { series: [{ kind: "bar", x: "city", y: "people" }] },
            [
                { city: "Lisboa", people: 545_000 },
                { city: "Porto", people: 232_000 },
            ],
        );
        const x = view.axisBy.x;
        const y = view.axisBy.y;
        if (!x || !y) throw new Error("no axes");
        const categories = model.get("axis-by", { id: "x" })?.categories;
        expect(
            formatAxisTicks(x, { ...(categories ? { categories } : {}) }).map(
                (label) => label.lines,
            ),
        ).toEqual([["Lisboa"], ["Porto"]]);
        // without the categories a band tick has no label of the library's
        expect(formatAxisTicks(x).map((label) => label.lines)).toEqual([
            [""],
            [""],
        ]);
        const labels = formatAxisTicks(y, {
            locale: "en-US",
            notation: "compact",
        }).map((label) => label.lines[0]);
        expect(labels[0]).toBe("0");
        expect(labels.at(-1)).toBe("550K");
        expect(labels).toContain("50K");
        expect(new Set(labels).size).toBe(labels.length);
    });
});
