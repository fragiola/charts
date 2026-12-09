// Structured navigation as model commands: every move (`next`, `previous`, `first`, `last`,
// `page`, `across`, `in`, `out`) at every level (chart, series, point), over gaps, hidden
// series, unsorted data and a zoomed view; no key and no engine is involved.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { announcementOf } from "../../src/keyboard/announcement.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import {
    type ChartModelOptions,
    createChartModel,
} from "../../src/model/create-chart-model.ts";
import { seriesOrder } from "../../src/navigation/series-order.ts";

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear" },
        { id: "y", dimension: "y", scale: "linear" },
    ],
    series: ["a", "b", "c", "empty"].map((id) => ({
        id,
        kind: id === "c" ? "scatter" : "line",
        xAxisId: "x",
        yAxisId: "y",
    })),
};

/**
 * a: x 0..99 with a gap at 5 and at 99; b: x 0.5, 2.5, ... (50 points); c: a scatter stored in
 * another order than its x; `empty` has no data.
 */
function setup(navigation?: ChartModelOptions["navigation"]) {
    const data = createChartData();
    data.set("a", {
        x: new Float64Array(100).map((_, i) => i),
        y: new Float64Array(100).map((_, i) =>
            i === 5 || i === 99 ? Number.NaN : i,
        ),
    });
    data.set("b", {
        x: new Float64Array(50).map((_, i) => i * 2 + 0.5),
        y: new Float64Array(50).fill(1),
    });
    data.set(
        "c",
        { x: new Float64Array([30, 10, 20]), y: new Float64Array([1, 2, 3]) },
        { sorted: false },
    );
    const model = createChartModel(DOCUMENT, {
        data,
        ...(navigation ? { navigation } : {}),
    });
    const point = (seriesId: string, index: number) => ({
        level: "point" as const,
        seriesId,
        index,
    });
    const series = (seriesId: string) => ({
        level: "series" as const,
        seriesId,
    });
    return { model, data, point, series };
}

describe("the focus, a level at a time", () => {
    it("starts on the chart, and reads the same from `focus`, `focused-point` and the `is` keys", () => {
        const { model, point, series } = setup();
        expect(model.get("focus")).toEqual({ level: "chart" });
        expect(model.get("focus")).toBe(model.get("focus"));
        model.run("series.focus", { seriesId: "b" });
        expect(model.get("focus")).toEqual(series("b"));
        expect(model.is("series-focused", { seriesId: "b" })).toBe(true);
        expect(model.get("focused-point")).toBeNull();
        model.run("point.focus", { seriesId: "b", index: 3 });
        expect(model.get("focus")).toEqual(point("b", 3));
        // one focus: on a point, its series is not the focused entity
        expect(model.is("series-focused", { seriesId: "b" })).toBe(false);
        expect(model.is("point-focused", { seriesId: "b", index: 3 })).toBe(
            true,
        );
        model.run("point.blur", {});
        expect(model.get("focus")).toEqual({ level: "chart" });
        expect(model.get("chart-json")).not.toHaveProperty("focusedSeriesId");
    });

    it("keeps the focus in the document, and loads it back", () => {
        const { model, data, series } = setup();
        model.run("series.focus", { seriesId: "c" });
        const saved = model.get("chart-json");
        expect(saved.focusedSeriesId).toBe("c");
        expect(createChartModel(saved, { data }).get("focus")).toEqual(
            series("c"),
        );
        // a document with both: the point is the focus
        const both = createChartModel(
            { ...saved, focusedPoint: { seriesId: "a", index: 1 } },
            { data },
        );
        expect(both.get("focus").level).toBe("point");
        expect(
            createChartModel.bind(null, { ...saved, focusedSeriesId: "zzz" }),
        ).toThrow();
    });

    it("refuses a hidden or unknown series, and says why", () => {
        const { model } = setup();
        model.run("series.hide", { seriesId: "b" });
        expect(model.check("series.focus", { seriesId: "b" })).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/seriesId" },
        });
        expect(model.check("series.focus", { seriesId: "z" })).toMatchObject({
            ok: false,
            error: { code: "not_found" },
        });
    });
});

describe("from the chart", () => {
    it("every forward move enters the first series, every backward move the last with data", () => {
        for (const [command, payload, seriesId] of [
            ["focus.next", {}, "a"],
            ["focus.first", {}, "a"],
            ["focus.in", {}, "a"],
            ["focus.across", { to: "next" }, "a"],
            ["focus.page", { to: "next" }, "a"],
            ["focus.previous", {}, "c"],
            ["focus.last", {}, "c"],
            ["focus.across", { to: "previous" }, "c"],
            ["focus.page", { to: "previous" }, "c"],
        ] as const) {
            const { model, series } = setup();
            const result = model.run(command, payload as never);
            expect(result, command).toEqual({
                ok: true,
                value: series(seriesId),
            });
            expect(model.get("focus")).toEqual(series(seriesId));
        }
    });

    it("cannot go out, and has nowhere to go with no visible series that has data", () => {
        const { model } = setup();
        expect(model.can("focus.out", {})).toBe(false);
        expect(model.check("focus.out", {})).toMatchObject({
            ok: false,
            error: { code: "refused" },
        });
        for (const seriesId of ["a", "b", "c"]) {
            model.run("series.hide", { seriesId });
        }
        const result = model.check("focus.in", {});
        expect(result.ok).toBe(false);
        expect(!result.ok && result.error.message).toMatch(/no visible series/);
    });

    it("is refused, with the reason, by a model that was given no data", () => {
        const model = createChartModel(DOCUMENT);
        const result = model.check("focus.next", {});
        expect(result).toMatchObject({ ok: false, error: { code: "refused" } });
        expect(!result.ok && result.error.message).toMatch(/data/);
    });
});

describe("among the series", () => {
    it("walks the series in the document's order and stops at the ends", () => {
        const { model, series } = setup();
        model.run("focus.in", {});
        expect(model.run("focus.next", {})).toEqual({
            ok: true,
            value: series("b"),
        });
        model.run("focus.next", {});
        expect(model.get("focus")).toEqual(series("c"));
        // `empty` has no data: not a stop
        expect(model.can("focus.next", {})).toBe(false);
        expect(model.check("focus.next", {})).toMatchObject({
            ok: false,
            error: { code: "refused", message: 'No series after "c"' },
        });
        model.run("focus.previous", {});
        expect(model.get("focus")).toEqual(series("b"));
        model.run("focus.first", {});
        expect(model.get("focus")).toEqual(series("a"));
        expect(model.can("focus.first", {})).toBe(false);
        expect(model.can("focus.previous", {})).toBe(false);
        model.run("focus.last", {});
        expect(model.get("focus")).toEqual(series("c"));
        expect(model.can("focus.last", {})).toBe(false);
    });

    it("`across` and `page` are the next and previous series", () => {
        const { model, series } = setup();
        model.run("series.focus", { seriesId: "a" });
        model.run("focus.across", { to: "next" });
        expect(model.get("focus")).toEqual(series("b"));
        model.run("focus.page", { to: "next" });
        expect(model.get("focus")).toEqual(series("c"));
        model.run("focus.across", { to: "previous" });
        model.run("focus.page", { to: "previous" });
        expect(model.get("focus")).toEqual(series("a"));
    });

    it("skips a hidden series, and leaves a series that gets hidden", () => {
        const { model, series } = setup();
        model.run("series.hide", { seriesId: "b" });
        model.run("focus.in", {});
        model.run("focus.next", {});
        expect(model.get("focus")).toEqual(series("c"));
        model.run("series.hide", { seriesId: "c" });
        expect(model.get("focus")).toEqual({ level: "chart" });
        model.run("series.show", { seriesId: "c" });
        model.run("series.focus", { seriesId: "c" });
        model.run("series.remove", { seriesId: "c" });
        expect(model.get("focus")).toEqual({ level: "chart" });
    });

    it("drills in to the first point with a value, and out to the chart", () => {
        const { model, point } = setup();
        model.run("series.focus", { seriesId: "a" });
        expect(model.run("focus.in", {})).toEqual({
            ok: true,
            value: point("a", 0),
        });
        model.run("series.focus", { seriesId: "a" });
        model.run("focus.out", {});
        expect(model.get("focus")).toEqual({ level: "chart" });
    });

    it("wraps around the ends only when the model is told to", () => {
        const { model, series } = setup({ wrap: true });
        model.run("series.focus", { seriesId: "c" });
        model.run("focus.next", {});
        expect(model.get("focus")).toEqual(series("a"));
        model.run("focus.previous", {});
        expect(model.get("focus")).toEqual(series("c"));
        model.run("series.hide", { seriesId: "a" });
        model.run("series.hide", { seriesId: "b" });
        // one series: there is no other to wrap to
        expect(model.can("focus.next", {})).toBe(false);
    });
});

describe("among the points", () => {
    it("steps in x order, skipping gaps, and stops at the ends", () => {
        const { model, point } = setup();
        model.run("point.focus", { seriesId: "a", index: 4 });
        expect(model.run("focus.next", {})).toEqual({
            ok: true,
            value: point("a", 6),
        });
        model.run("focus.previous", {});
        expect(model.get("focus")).toEqual(point("a", 4));
        model.run("point.focus", { seriesId: "a", index: 0 });
        expect(model.can("focus.previous", {})).toBe(false);
        // the last point is a gap: 98 is the end
        model.run("point.focus", { seriesId: "a", index: 98 });
        expect(model.check("focus.next", {})).toMatchObject({
            ok: false,
            error: { code: "refused", message: "No point after this one" },
        });
        expect(model.get("focus")).toEqual(point("a", 98));
    });

    it("walks an unsorted series by x, whatever its stored order", () => {
        const { model, data, point } = setup();
        const stored = data.get("c");
        if (!stored) throw new Error("no series");
        const order = seriesOrder(stored);
        expect([0, 1, 2].map((rank) => order.indexAt(rank))).toEqual([1, 2, 0]);
        model.run("series.focus", { seriesId: "c" });
        const walked = [model.run("focus.in", {})];
        walked.push(model.run("focus.next", {}));
        walked.push(model.run("focus.next", {}));
        expect(walked.map((result) => result.ok && result.value)).toEqual([
            point("c", 1),
            point("c", 2),
            point("c", 0),
        ]);
        expect(model.can("focus.next", {})).toBe(false);
        model.run("focus.first", {});
        expect(model.get("focus")).toEqual(point("c", 1));
        model.run("focus.last", {});
        expect(model.get("focus")).toEqual(point("c", 0));
    });

    it("first, last and page stay in a zoomed view; scope `all` leaves it, and the view follows", () => {
        const { model, point } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [20, 59] });
        model.run("series.focus", { seriesId: "a" });
        // in: the first point in view, not the series' first
        model.run("focus.in", {});
        expect(model.get("focus")).toEqual(point("a", 20));
        model.run("point.focus", { seriesId: "a", index: 30 });
        model.run("focus.page", { to: "next" });
        expect(model.get("focus")).toEqual(point("a", 34));
        model.run("focus.page", { to: "previous" });
        model.run("focus.page", { to: "previous" });
        expect(model.get("focus")).toEqual(point("a", 26));
        model.run("focus.last", {});
        expect(model.get("focus")).toEqual(point("a", 59));
        expect(model.can("focus.last", {})).toBe(false);
        model.run("focus.first", { scope: "view" });
        expect(model.get("focus")).toEqual(point("a", 20));
        expect(model.get("viewport").x).toEqual([20, 59]);
        model.run("focus.last", { scope: "all" });
        // the series' last point with a value, brought into view by the same commit
        expect(model.get("focus")).toEqual(point("a", 98));
        const [from, until] = model.get("viewport").x ?? [0, 0];
        expect(from).toBeLessThanOrEqual(98);
        expect(until).toBeGreaterThanOrEqual(98);
        expect(until - from).toBeCloseTo(39);
        model.run("focus.first", { scope: "all" });
        expect(model.get("focus")).toEqual(point("a", 0));
        expect(model.get("viewport").x?.[0]).toBe(0);
    });

    it("a step out of a zoomed view pans it in one commit", () => {
        const { model, point } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [20, 59] });
        model.run("point.focus", { seriesId: "a", index: 59 });
        const events: string[] = [];
        model.subscribe((event) => events.push(event.command));
        model.run("focus.next", {});
        expect(events).toEqual(["focus.next"]);
        expect(model.get("focus")).toEqual(point("a", 60));
        expect(model.get("viewport").x?.[1]).toBeGreaterThanOrEqual(60);
    });

    it("a page stops at the series' end, on a point with a value", () => {
        const { model, point } = setup();
        model.run("point.focus", { seriesId: "a", index: 95 });
        model.run("focus.page", { to: "next" });
        expect(model.get("focus")).toEqual(point("a", 98));
        expect(model.can("focus.page", { to: "next" })).toBe(false);
        model.run("point.focus", { seriesId: "a", index: 3 });
        model.run("focus.page", { to: "previous" });
        expect(model.get("focus")).toEqual(point("a", 0));
    });

    it("goes across to the other series at the nearest x, skipping hidden ones", () => {
        const { model, point } = setup();
        model.run("point.focus", { seriesId: "a", index: 41 });
        expect(model.run("focus.across", { to: "next" })).toEqual({
            ok: true,
            value: point("b", 20),
        });
        model.run("focus.across", { to: "previous" });
        expect(model.get("focus")).toEqual(point("a", 40));
        expect(model.can("focus.across", { to: "previous" })).toBe(false);
        model.run("series.hide", { seriesId: "b" });
        model.run("point.focus", { seriesId: "a", index: 21 });
        model.run("focus.across", { to: "next" });
        // c's point nearest x = 21 is the one at x = 20
        expect(model.get("focus")).toEqual(point("c", 2));
    });

    it("lands across on a point with a value when the nearest is a gap", () => {
        const { model, point } = setup();
        model.run("point.focus", { seriesId: "b", index: 2 });
        model.run("focus.across", { to: "previous" });
        // b's x = 4.5 is nearest a's 4 and 5; 5 is a gap
        expect(model.get("focus")).toEqual(point("a", 4));
    });

    it("cannot drill in further; out goes to its series", () => {
        const { model, series } = setup();
        model.run("point.focus", { seriesId: "b", index: 7 });
        const result = model.check("focus.in", {});
        expect(result).toMatchObject({ ok: false, error: { code: "refused" } });
        model.run("focus.out", {});
        expect(model.get("focus")).toEqual(series("b"));
    });

    it("wraps a step and `across` when the model is told to; a page never wraps", () => {
        const { model, point } = setup({ wrap: true });
        model.run("point.focus", { seriesId: "a", index: 98 });
        model.run("focus.next", {});
        expect(model.get("focus")).toEqual(point("a", 0));
        model.run("focus.previous", {});
        expect(model.get("focus")).toEqual(point("a", 98));
        expect(model.can("focus.page", { to: "next" })).toBe(false);
        model.run("point.focus", { seriesId: "c", index: 2 });
        model.run("focus.across", { to: "next" });
        expect(model.get("focus")).toEqual(point("a", 20));
    });

    it("finds a point again from an end when its index left the data", () => {
        const { model, data, point, series } = setup();
        model.run("point.focus", { seriesId: "b", index: 49 });
        data.set("b", {
            x: new Float64Array([1, 2, 3]),
            y: new Float64Array([1, 1, 1]),
        });
        model.run("focus.previous", {});
        expect(model.get("focus")).toEqual(point("b", 2));
        model.run("point.focus", { seriesId: "b", index: 40 });
        model.run("focus.out", {});
        expect(model.get("focus")).toEqual(series("b"));
    });
});

describe("a model that remembers", () => {
    it("goes back in to the series and the point it left", () => {
        const { model, point, series } = setup({ remember: true });
        model.run("point.focus", { seriesId: "b", index: 12 });
        model.run("focus.out", {});
        model.run("focus.out", {});
        expect(model.get("focus")).toEqual({ level: "chart" });
        expect(model.run("focus.in", {})).toEqual({
            ok: true,
            value: series("b"),
        });
        expect(model.run("focus.in", {})).toEqual({
            ok: true,
            value: point("b", 12),
        });
        // another series has no place to go back to: its first point
        model.run("focus.out", {});
        model.run("focus.next", {});
        model.run("focus.in", {});
        expect(model.get("focus")).toEqual(point("c", 1));
        // the place moves with the data, and goes with its series
        model.run("focus.out", {});
        model.run("points.shift", { seriesId: "c", by: 1 });
        expect(model.get("chart-state").focusReturn).toEqual({
            seriesId: "c",
            index: 2,
        });
        model.run("series.hide", { seriesId: "c" });
        expect(model.get("chart-state").focusReturn).toBeUndefined();
    });

    it("is not the default: in goes to the first series and the first point", () => {
        const { model, point, series } = setup();
        model.run("point.focus", { seriesId: "b", index: 12 });
        model.run("focus.out", {});
        expect(model.get("chart-state").focusReturn).toBeUndefined();
        model.run("focus.in", {});
        expect(model.get("focus")).toEqual(point("b", 0));
        model.run("focus.out", {});
        model.run("focus.out", {});
        model.run("focus.in", {});
        expect(model.get("focus")).toEqual(series("a"));
    });
});

describe("the whole navigation as JSON", () => {
    it("runs through `dispatch` alone: no key, no engine, every result the focus", () => {
        const { model } = setup();
        const script = [
            ['{"command":"focus.in"}', "series a"],
            ['{"command":"focus.next"}', "series b"],
            ['{"command":"focus.in"}', "point b 0"],
            ['{"command":"focus.next"}', "point b 1"],
            ['{"command":"focus.page","payload":{"to":"next"}}', "point b 6"],
            [
                '{"command":"focus.across","payload":{"to":"previous"}}',
                "point a 12",
            ],
            [
                '{"command":"focus.last","payload":{"scope":"all"}}',
                "point a 98",
            ],
            ['{"command":"focus.first"}', "point a 0"],
            ['{"command":"focus.previous"}', "refused"],
            [
                '{"command":"focus.across","payload":{"to":"up"}}',
                "invalid_payload",
            ],
            ['{"command":"focus.out"}', "series a"],
            ['{"command":"focus.out"}', "chart"],
            ['{"command":"focus.out"}', "refused"],
        ] as const;
        const seen = script.map(([json]) => {
            const result = model.dispatch(JSON.parse(json));
            if (!result.ok) return result.error.code;
            const focus = result.value as {
                level: string;
                seriesId?: string;
                index?: number;
            };
            return [focus.level, focus.seriesId, focus.index]
                .filter((part) => part !== undefined)
                .join(" ");
        });
        expect(seen).toEqual(script.map(([, expected]) => expected));
        // and the catalogue describes every move for an assistant
        const names = model.get("commands").map((command) => command.name);
        expect(names).toEqual(
            expect.arrayContaining([
                "series.focus",
                "focus.next",
                "focus.previous",
                "focus.first",
                "focus.last",
                "focus.page",
                "focus.across",
                "focus.in",
                "focus.out",
            ]),
        );
        for (const command of model.get("commands")) {
            if (command.name.startsWith("focus.")) {
                expect(command.description).toMatch(/three levels/);
            }
        }
    });

    it("moves atomically inside a batch", () => {
        const { model, point } = setup();
        const result = model.run("batch", {
            commands: [
                { command: "focus.in" },
                { command: "focus.in" },
                { command: "focus.next" },
            ],
        });
        expect(result.ok).toBe(true);
        expect(model.get("focus")).toEqual(point("a", 1));
        // one refused move undoes the whole step
        const refused = model.run("batch", {
            commands: [
                { command: "focus.out" },
                { command: "focus.in" },
                { command: "focus.in" },
                { command: "focus.in" },
            ],
        });
        expect(refused.ok).toBe(false);
        expect(model.get("focus")).toEqual(point("a", 1));
    });
});

describe("where a series' points are, not how they are stored", () => {
    const f = (...values: number[]) => Float64Array.from(values);
    const walk = (
        model: ReturnType<typeof createChartModel>,
        command: "focus.next" | "focus.previous",
    ) => {
        const indexes: number[] = [];
        for (;;) {
            const result = model.run(command, {});
            if (!result.ok || result.value.level !== "point") return indexes;
            indexes.push(result.value.index);
        }
    };
    const HORIZONTAL: ChartDocument = {
        version: 1,
        axes: [
            {
                id: "month",
                dimension: "y",
                scale: "band",
                categories: ["jan", "feb", "mar", "apr", "may", "jun"],
            },
            { id: "amount", dimension: "x", scale: "linear" },
        ],
        series: ["north", "south"].map((id) => ({
            id,
            kind: "bar",
            xAxisId: "amount",
            yAxisId: "month",
        })),
    };
    /** horizontal bars: the value is `x`, the category `y`; south has no value in mar */
    function horizontal() {
        const data = createChartData();
        const y = f(0, 1, 2, 3, 4, 5);
        data.set(
            "north",
            { x: f(30, 50, 20, 40, 10, 60), y },
            { sorted: false },
        );
        data.set(
            "south",
            { x: f(10, 25, Number.NaN, 15, 45, 5), y },
            { sorted: false },
        );
        return { data, model: createChartModel(HORIZONTAL, { data }) };
    }

    it("walks horizontal bars by category, whatever their values, and across at the same category", () => {
        const { model } = horizontal();
        model.run("series.focus", { seriesId: "north" });
        expect(model.run("focus.in", {})).toMatchObject({
            value: { seriesId: "north", index: 0 },
        });
        expect(walk(model, "focus.next")).toEqual([1, 2, 3, 4, 5]);
        expect(walk(model, "focus.previous")).toEqual([4, 3, 2, 1, 0]);
        model.run("point.focus", { seriesId: "north", index: 1 });
        expect(model.run("focus.across", { to: "next" })).toMatchObject({
            value: { seriesId: "south", index: 1 },
        });
        // a bar with no value (its `x` here) is a gap: skipped
        expect(walk(model, "focus.next")).toEqual([3, 4, 5]);
    });

    it("keeps horizontal bars' ends in the zoomed band axis, and pans that axis to a bar", () => {
        const { model } = horizontal();
        model.run("viewport.zoom", { axisId: "month", domain: [2, 4] });
        model.run("point.focus", { seriesId: "north", index: 3 });
        expect(model.run("focus.first", {})).toMatchObject({
            value: { index: 2 },
        });
        expect(model.run("focus.last", {})).toMatchObject({
            value: { index: 3 },
        });
        expect(model.get("viewport")).toEqual({ month: [2, 4] });
        model.run("focus.next", {});
        // the band axis moved to show the bar; the value axis was never zoomed
        const [from, until] = model.get("viewport").month ?? [0, 0];
        expect(from).toBeLessThanOrEqual(4.5);
        expect(until).toBeGreaterThanOrEqual(4.5);
        expect(model.get("viewport").amount).toBeUndefined();
    });

    it("brings a band in view whole, to the edge it came in from", () => {
        const { model } = horizontal();
        // band 3 (apr) is drawn from 3 to 3.8: its middle shows, its end does not
        model.run("viewport.zoom", { axisId: "month", domain: [1, 3.5] });
        model.run("point.focus", { seriesId: "north", index: 2 });
        model.run("focus.next", {});
        expect(model.get("focus")).toMatchObject({ index: 3 });
        const [from, until] = model.get("viewport").month ?? [0, 0];
        expect(until).toBeCloseTo(3.8, 9);
        expect(until - from).toBeCloseTo(2.5, 9);
        // and back, to band 1's start
        model.run("focus.previous", {});
        model.run("focus.previous", {});
        expect(model.get("focus")).toMatchObject({ index: 1 });
        expect(model.get("viewport").month?.[0]).toBeCloseTo(1, 9);
    });

    it("walks vertical bars by index: their x is not their place", () => {
        const data = createChartData();
        data.set(
            "b",
            { x: f(3, 1, 2, 0), y: f(1, 2, 3, 4) },
            { sorted: false },
        );
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    {
                        id: "x",
                        dimension: "x",
                        scale: "band",
                        categories: ["a", "b", "c", "d"],
                    },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [{ id: "b", kind: "bar", xAxisId: "x", yAxisId: "y" }],
            },
            { data },
        );
        model.run("series.focus", { seriesId: "b" });
        model.run("focus.in", {});
        expect(model.get("focus")).toMatchObject({ index: 0 });
        expect(walk(model, "focus.next")).toEqual([1, 2, 3]);
    });

    it("first and last stay in a zoomed band axis for points on categories too", () => {
        const data = createChartData();
        data.set("l", { x: f(0, 1, 2, 3, 4, 5), y: f(1, 2, 3, 4, 5, 6) });
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    {
                        id: "x",
                        dimension: "x",
                        scale: "band",
                        categories: ["a", "b", "c", "d", "e", "f"],
                    },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [{ id: "l", kind: "line", xAxisId: "x", yAxisId: "y" }],
            },
            { data },
        );
        model.run("viewport.zoom", { axisId: "x", domain: [2, 4] });
        model.run("series.focus", { seriesId: "l" });
        model.run("focus.in", {});
        expect(model.get("focus")).toMatchObject({ index: 2 });
        model.run("focus.last", {});
        expect(model.get("focus")).toMatchObject({ index: 3 });
        expect(model.get("viewport")).toEqual({ x: [2, 4] });
        model.run("focus.first", { scope: "all" });
        expect(model.get("focus")).toMatchObject({ index: 0 });
    });

    it("walks a scatter with points that have no x: by x, the unplaced ones skipped", () => {
        const data = createChartData();
        data.set(
            "u",
            {
                x: f(5, Number.NaN, 1, 3, Number.NaN, 2),
                y: f(1, 2, 3, 4, 5, 6),
            },
            { sorted: false },
        );
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [
                    { id: "u", kind: "scatter", xAxisId: "x", yAxisId: "y" },
                ],
            },
            { data },
        );
        model.run("series.focus", { seriesId: "u" });
        model.run("focus.in", {});
        expect(model.get("focus")).toMatchObject({ index: 2 });
        expect(walk(model, "focus.next")).toEqual([5, 3, 0]);
        expect(walk(model, "focus.previous")).toEqual([3, 5, 2]);
        expect(model.run("focus.last", { scope: "all" })).toMatchObject({
            value: { index: 0 },
        });
    });

    it("brings a point into a zoomed log axis without changing how far it is zoomed", () => {
        const data = createChartData();
        data.set("l", {
            x: f(1, 10, 100, 1000, 10000, 100000),
            y: f(1, 2, 3, 4, 5, 6),
        });
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "log" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [{ id: "l", kind: "line", xAxisId: "x", yAxisId: "y" }],
            },
            { data },
        );
        model.run("viewport.zoom", { axisId: "x", domain: [10, 100] });
        model.run("point.focus", { seriesId: "l", index: 2 });
        const decades = () => {
            const [from, until] = model.get("viewport").x ?? [1, 1];
            return Math.log10(until / from);
        };
        for (const [command, x] of [
            ["focus.next", 1000],
            ["focus.next", 10000],
            ["focus.previous", 1000],
            ["focus.previous", 100],
            ["focus.previous", 10],
        ] as const) {
            model.run(command, {});
            const [from, until] = model.get("viewport").x ?? [0, 0];
            expect(from).toBeLessThanOrEqual(x);
            expect(until).toBeGreaterThanOrEqual(x);
            // one decade in view, as the user zoomed it
            expect(decades()).toBeCloseTo(1);
        }
        model.run("focus.first", { scope: "all" });
        expect(model.get("viewport").x?.[0]).toBeCloseTo(1);
        expect(decades()).toBeCloseTo(1);
    });
});

describe("the announced place of a point", () => {
    it("is a bar's category, not the rank of its value", () => {
        const data = createChartData();
        data.set(
            "north",
            {
                x: new Float64Array([30, 50, 20]),
                y: new Float64Array([0, 1, 2]),
            },
            { sorted: false },
        );
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    {
                        id: "month",
                        dimension: "y",
                        scale: "band",
                        categories: ["jan", "feb", "mar"],
                    },
                    { id: "amount", dimension: "x", scale: "linear" },
                ],
                series: [
                    {
                        id: "north",
                        kind: "bar",
                        xAxisId: "amount",
                        yAxisId: "month",
                    },
                ],
            },
            { data },
        );
        const said: unknown[] = [];
        model.subscribe((event) => said.push(announcementOf(event, data)));
        model.run("point.focus", { seriesId: "north", index: 1 });
        expect(said.at(-1)).toMatchObject({
            kind: "focus",
            index: 1,
            position: 2,
            count: 3,
        });
    });
});
