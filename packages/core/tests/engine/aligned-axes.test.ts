// A second value axis whose ticks sit on the first one's gridlines (Issue #66, `alignTicks`).
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { validateChart } from "../../src/model/validate-chart.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 50 };

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "left", dimension: "y", scale: "linear", nice: true },
        {
            id: "right",
            dimension: "y",
            scale: "linear",
            nice: true,
            alignTicks: "left",
        },
    ],
    series: [
        { id: "a", kind: "line", xAxisId: "x", yAxisId: "left" },
        { id: "b", kind: "line", xAxisId: "x", yAxisId: "right" },
    ],
};

function chart(
    left: readonly number[],
    right: readonly number[],
    document = DOCUMENT,
) {
    const data = createChartData();
    const model = createChartModel(document, {
        extentOf: dataExtentOf(data),
    });
    const x = Float64Array.from(left, (_, i) => i);
    data.set("a", { x, y: Float64Array.from(left) });
    data.set("b", { x, y: Float64Array.from(right) });
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS });
    engine.adapter.attach(fakeElement());
    return { model, data, engine };
}

describe("alignTicks", () => {
    it.each([
        [
            [0, 40, 100],
            [0, 3, 7],
        ],
        [
            [12, 87, 61],
            [-3, 2500, 1200],
        ],
        [
            [-40, 15, 60],
            [-0.2, 0.7, 0.1],
        ],
        [
            [0.1, 0.9, 0.5],
            [-8000, -120, -500],
        ],
        [
            [-5, -1, -3],
            [-1000, 400, 0],
        ],
    ])(
        "puts the second axis' ticks on the first one's pixels (%j, %j)",
        (left, right) => {
            const { engine } = chart(left, right);
            const view = engine.get("view");
            const first = view.axisBy.left;
            const second = view.axisBy.right;
            if (!first || !second) throw new Error("no axes");
            expect(second.ticks.length).toBe(first.ticks.length);
            second.ticks.forEach((tick, i) => {
                expect(tick.position).toBeCloseTo(
                    first.ticks[i]?.position as number,
                    6,
                );
            });
            // its data is inside its domain
            expect(second.domain[0]).toBeLessThanOrEqual(Math.min(...right));
            expect(second.domain[1]).toBeGreaterThanOrEqual(Math.max(...right));
        },
    );

    it("follows the first axis' zoom; a zoomed aligned axis is its own", () => {
        const { engine, model } = chart([0, 40, 100], [0, 3, 7]);
        model.run("viewport.zoom", { axisId: "left", domain: [10, 50] });
        let view = engine.get("view");
        view.axisBy.right?.ticks.forEach((tick, i) => {
            expect(tick.position).toBeCloseTo(
                view.axisBy.left?.ticks[i]?.position as number,
                6,
            );
        });
        model.run("viewport.zoom", { axisId: "right", domain: [1, 2] });
        view = engine.get("view");
        expect(view.axisBy.right?.domain).toEqual([1, 2]);
    });

    it("is refused on a missing axis, across dimensions, off linear scales, or in a loop", () => {
        const paths = (axes: ChartDocument["axes"]) =>
            validateChart({ version: 1, axes, series: [] }).map((issue) => [
                issue.path,
                issue.message,
            ]);
        expect(
            paths([
                { id: "a", dimension: "y", scale: "linear", alignTicks: "z" },
            ]),
        ).toEqual([["/axes/0/alignTicks", "names no axis"]]);
        expect(
            paths([
                { id: "x", dimension: "x", scale: "linear" },
                { id: "a", dimension: "y", scale: "linear", alignTicks: "x" },
            ]),
        ).toEqual([["/axes/1/alignTicks", "names a x axis"]]);
        expect(
            paths([
                { id: "l", dimension: "y", scale: "log" },
                { id: "a", dimension: "y", scale: "linear", alignTicks: "l" },
            ]),
        ).toEqual([
            [
                "/axes/1/alignTicks",
                "aligns a linear axis on a linear axis only",
            ],
        ]);
        expect(
            paths([
                { id: "a", dimension: "y", scale: "linear", alignTicks: "b" },
                { id: "b", dimension: "y", scale: "linear", alignTicks: "c" },
                { id: "c", dimension: "y", scale: "linear", alignTicks: "a" },
            ]).map(([path]) => path),
        ).toEqual([
            "/axes/0/alignTicks",
            "/axes/1/alignTicks",
            "/axes/2/alignTicks",
        ]);
        expect(
            paths([
                { id: "a", dimension: "y", scale: "linear", alignTicks: "a" },
            ]),
        ).toEqual([["/axes/0/alignTicks", "makes a loop of aligned axes"]]);
    });

    it("is set and removed with axis.set, and keeps its target from being removed", () => {
        const { model } = chart([0, 1], [0, 1], {
            ...DOCUMENT,
            axes: DOCUMENT.axes.map(({ alignTicks: _, ...axis }) => axis),
        });
        expect(
            model.run("axis.set", { axisId: "right", alignTicks: "left" }).ok,
        ).toBe(true);
        expect(
            model.check("axis.set", { axisId: "left", alignTicks: "right" }),
        ).toMatchObject({ ok: false, error: { code: "refused" } });
        model.run("series.remove", { seriesId: "a" });
        expect(model.check("axis.remove", { axisId: "left" })).toMatchObject({
            ok: false,
            error: {
                code: "refused",
                message: 'Axis "right" aligns its ticks on axis "left"',
            },
        });
        model.run("axis.set", { axisId: "right", alignTicks: null });
        expect(model.run("axis.remove", { axisId: "left" }).ok).toBe(true);
    });
});
