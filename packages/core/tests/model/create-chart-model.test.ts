import { describe, expect, it } from "vitest";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import {
    ChartValidationError,
    validateChart,
} from "../../src/model/validate-chart.ts";
import { DOCUMENT } from "../fixtures/chart.ts";

describe("createChartModel", () => {
    it("loads in plain Node, with no DOM", () => {
        expect(typeof globalThis.document).toBe("undefined");
        expect(typeof globalThis.window).toBe("undefined");
        const model = createChartModel(DOCUMENT);
        expect(model.get("visible-series").map((series) => series.id)).toEqual([
            "a",
            "b",
            "c",
        ]);
    });

    it("normalizes, freezes, and writes back the document (a stable round trip)", () => {
        const model = createChartModel(DOCUMENT);
        const state = model.get("chart-state");
        expect(Object.isFrozen(state)).toBe(true);
        expect(Object.isFrozen(state.series[0])).toBe(true);
        expect(state.series[0]?.hidden).toBe(false);
        expect(state.viewport).toEqual({});
        expect(state.brush).toBeNull();
        const json = model.get("chart-json");
        expect(Object.isFrozen(json)).toBe(false);
        expect(createChartModel(json).get("chart-json")).toEqual(json);
    });

    it("generates missing ids, with an injectable source", () => {
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                    { dimension: "y", scale: "linear" },
                ],
                series: [{ kind: "line", xAxisId: "x", yAxisId: "y" }],
            },
            { createId: (kind) => `${kind}-generated` },
        );
        expect(model.get("chart-state").series[0]?.id).toBe("series-generated");
        expect(model.get("chart-state").axes[2]?.id).toBe("axis-generated");
    });

    it("throws ChartValidationError with every issue's path; validateChart returns them", () => {
        const bad = {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "time" },
                { id: "x", dimension: "y", scale: "linear" },
            ],
            series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "nope" }],
            selection: [{ seriesId: "z", index: 0 }],
        };
        expect(validateChart(bad).map((issue) => issue.path)).toEqual([
            "/axes/1/id",
            // the second "x" is a y axis: the series' x axis now names a y axis
            "/series/0/xAxisId",
            "/series/0/yAxisId",
            "/selection/0/seriesId",
        ]);
        expect(() => createChartModel(bad)).toThrow(ChartValidationError);
        try {
            createChartModel({ version: 2, axes: [], series: [] });
        } catch (error) {
            expect((error as ChartValidationError).issues[0]?.path).toBe(
                "/version",
            );
        }
        expect(
            validateChart({ version: 1, axes: [], series: [], extra: 1 })[0]
                ?.path,
        ).toBe("/extra");
        expect(validateChart(DOCUMENT)).toEqual([]);
    });

    it("answers its get and is keys", () => {
        const model = createChartModel(DOCUMENT);
        expect(model.get("series-by", { id: "b" })?.yAxisId).toBe("y2");
        expect(model.get("axis-by", { id: "x" })?.scale).toBe("time");
        expect(model.get("series-by", { id: "none" })).toBeUndefined();
        expect(model.is("series-hidden", { seriesId: "a" })).toBe(false);
        model.run("series.hide", { seriesId: "a" });
        expect(model.is("series-hidden", { seriesId: "a" })).toBe(true);
        expect(model.get("visible-series").map((series) => series.id)).toEqual([
            "b",
            "c",
        ]);
        // the same list while the series do not change
        expect(model.get("visible-series")).toBe(model.get("visible-series"));
        model.run("selection.set", { points: [{ seriesId: "b", index: 4 }] });
        expect(model.is("point-selected", { seriesId: "b", index: 4 })).toBe(
            true,
        );
        expect(model.is("point-selected", { seriesId: "b", index: 5 })).toBe(
            false,
        );
        expect(model.is("viewport-zoomed")).toBe(false);
        model.run("viewport.zoom", { axisId: "x", domain: [10, 20] });
        expect(model.is("viewport-zoomed")).toBe(true);
        expect(model.is("axis-zoomed", { axisId: "x" })).toBe(true);
        expect(model.is("axis-zoomed", { axisId: "y" })).toBe(false);
        expect(model.get("viewport")).toEqual({ x: [10, 20] });
        expect(model.get("focused-point")).toBeNull();
        expect(model.get("brush")).toBeNull();
    });

    it("lists every command with its description and schemas", () => {
        const commands = createChartModel(DOCUMENT).get("commands");
        expect(commands.map((command) => command.name)).toEqual([
            "chart.set",
            "axis.add",
            "axis.set",
            "axis.remove",
            "series.add",
            "series.set",
            "series.move",
            "series.remove",
            "series.hide",
            "series.show",
            "series.toggle",
            "viewport.zoom",
            "viewport.pan",
            "viewport.fit",
            "viewport.reset",
            "viewport.follow",
            "brush.set",
            "brush.clear",
            "selection.set",
            "selection.add",
            "selection.remove",
            "selection.toggle",
            "selection.clear",
            "series.focus",
            "point.focus",
            "point.blur",
            "focus.next",
            "focus.previous",
            "focus.first",
            "focus.last",
            "focus.page",
            "focus.across",
            "focus.in",
            "focus.out",
            "annotation.add",
            "annotation.set",
            "annotation.remove",
            "points.shift",
            "batch",
        ]);
        for (const command of commands) {
            expect(command.description.length).toBeGreaterThan(10);
            expect(command.payloadSchema).toBeTypeOf("object");
            expect(command.resultSchema).toBeTypeOf("object");
        }
    });

    it("exposes exactly the verbs, dispatch, use and subscribe, frozen", () => {
        const model = createChartModel(DOCUMENT);
        expect(Object.keys(model).sort()).toEqual(
            [
                "can",
                "check",
                "dispatch",
                "get",
                "is",
                "run",
                "subscribe",
                "use",
            ].sort(),
        );
        expect(Object.isFrozen(model)).toBe(true);
        // a new read is a new key, never a new method
        for (const value of Object.values(model)) {
            expect(value).toBeTypeOf("function");
        }
    });

    it("answers a key it does not have with undefined or false, never a throw", () => {
        const model = createChartModel(DOCUMENT);
        expect(model.get("camera" as never)).toBeUndefined();
        expect((model.is as (key: string) => boolean)("series-visible")).toBe(
            false,
        );
        expect(model.get("series-by", null as never)).toBeUndefined();
        expect(model.is("axis-zoomed", { axisId: "__proto__" })).toBe(false);
    });

    it("binds nothing to `this`: verbs work destructured", () => {
        const { run, get, can, check, is, dispatch, use, subscribe } =
            createChartModel(DOCUMENT);
        const events: string[] = [];
        const remove = use((_context, next) => next());
        subscribe((event) => events.push(event.command));
        expect(run("series.hide", { seriesId: "a" }).ok).toBe(true);
        expect(can("series.show", { seriesId: "a" })).toBe(true);
        expect(check("series.show", { seriesId: "z" }).ok).toBe(false);
        expect(is("series-hidden", { seriesId: "a" })).toBe(true);
        expect(dispatch({ command: "brush.clear" }).ok).toBe(true);
        remove();
        expect(events).toEqual(["series.hide", "brush.clear"]);
        expect(get("series-by", { id: "a" })?.hidden).toBe(true);
    });
});
