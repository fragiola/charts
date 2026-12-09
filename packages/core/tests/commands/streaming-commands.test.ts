// The model's side of a stream: which zoomed axes follow the end of their extent (`follow`,
// `viewport.follow`), and the point references moved with their data (`points.shift`).
import { describe, expect, expectTypeOf, it } from "vitest";
import type { PayloadOf, ResultOf } from "../../src/commands/command-types.ts";
import type { pointsShift } from "../../src/commands/points.ts";
import type { viewportFollow } from "../../src/commands/viewport.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { ChartValidationError } from "../../src/model/validate-chart.ts";
import type { followSchema } from "../../src/schema/chart-schema.ts";
import { chartSchema } from "../../src/schema/chart-schema.ts";
import type { FromSchema } from "../../src/schema/from-schema.ts";
import { validateSchema } from "../../src/schema/validate-schema.ts";
import { createFixture, DOCUMENT } from "../fixtures/chart.ts";

describe("the axes that follow their extent's end", () => {
    it("a domain brought to the end of the extent follows; one moved away does not", () => {
        // the fixture's x extent is [0, 999 000]
        const { model } = createFixture();
        expect(model.get("follow")).toEqual([]);
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 300_000] });
        expect(model.get("follow")).toEqual([]);
        expect(model.is("axis-following", { axisId: "x" })).toBe(false);
        // a pan stopped by the extent's end
        model.run("viewport.pan", { axisId: "x", by: 5_000_000 });
        expect(model.get("viewport").x).toEqual([799_000, 999_000]);
        expect(model.get("follow")).toEqual(["x"]);
        expect(model.is("axis-following", { axisId: "x" })).toBe(true);
        // a pan that moves nothing keeps it
        model.run("viewport.pan", { axisId: "x", by: 0 });
        expect(model.get("follow")).toEqual(["x"]);
        model.run("viewport.pan", { axisId: "x", by: -1000 });
        expect(model.get("follow")).toEqual([]);
        expect("follow" in model.get("chart-state")).toBe(false);
        // a zoom to a domain that ends at the extent's end, and one around its end
        model.run("viewport.zoom", { axisId: "x", domain: [500_000, 999_000] });
        expect(model.get("follow")).toEqual(["x"]);
        model.run("viewport.zoom", {
            axisId: "x",
            factor: 0.5,
            around: 999_000,
        });
        expect(model.get("viewport").x).toEqual([749_500, 999_000]);
        expect(model.get("follow")).toEqual(["x"]);
        // a zoom around a value inside takes the end away
        model.run("viewport.zoom", {
            axisId: "x",
            factor: 0.5,
            around: 800_000,
        });
        expect(model.get("follow")).toEqual([]);
    });

    it("a step that ends a hair short of the end is at the end; a domain given as it is stays as given", () => {
        const { model } = createFixture();
        model.run("viewport.zoom", { axisId: "x", domain: [799_000, 999_000] });
        // a zoom around a value a thousandth of the span from the end (a pixel from the edge)
        model.run("viewport.zoom", {
            axisId: "x",
            factor: 0.8,
            around: 998_800,
        });
        expect(model.get("viewport").x?.[1]).toBe(999_000);
        expect(model.get("follow")).toEqual(["x"]);
        model.run("viewport.pan", { axisId: "x", by: -50 });
        expect(model.get("viewport").x?.[1]).toBe(999_000);
        // a step that really leaves the end
        model.run("viewport.pan", { axisId: "x", by: -500 });
        expect(model.get("viewport").x?.[1]).toBe(998_500);
        expect(model.get("follow")).toEqual([]);
        model.run("viewport.zoom", { axisId: "x", domain: [800_000, 998_990] });
        expect(model.get("viewport").x).toEqual([800_000, 998_990]);
        expect(model.get("follow")).toEqual([]);
    });

    it("an axis that is not zoomed shows everything: it follows without being listed", () => {
        const { model } = createFixture();
        expect(model.is("axis-following", { axisId: "x" })).toBe(true);
        model.run("viewport.zoom", { axisId: "x", domain: [500_000, 999_000] });
        model.run("viewport.zoom", { axisId: "y", domain: [0, 5] });
        model.run("viewport.reset", { axisId: "x" });
        expect(model.get("follow")).toEqual([]);
        expect(model.is("axis-following", { axisId: "x" })).toBe(true);
        model.run("viewport.zoom", { axisId: "x", domain: [500_000, 999_000] });
        model.run("viewport.reset", {});
        expect(model.get("follow")).toEqual([]);
    });

    it("viewport.follow moves a zoomed domain to the end, keeping its span, and stops on request", () => {
        const { model } = createFixture();
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 300_000] });
        expect(model.run("viewport.follow", { axisId: "x" })).toEqual({
            ok: true,
            value: { axisId: "x", domain: [799_000, 999_000], following: true },
        });
        expect(model.get("follow")).toEqual(["x"]);
        expect(
            model.run("viewport.follow", { axisId: "x", follow: false }),
        ).toEqual({
            ok: true,
            value: {
                axisId: "x",
                domain: [799_000, 999_000],
                following: false,
            },
        });
        expect(model.get("follow")).toEqual([]);
        expect(model.is("axis-following", { axisId: "x" })).toBe(false);
        // an axis that is not zoomed has nothing to move
        expect(model.run("viewport.follow", { axisId: "y" })).toEqual({
            ok: true,
            value: { axisId: "y", domain: null, following: false },
        });
        expect(model.run("viewport.follow", { axisId: "z" })).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/axisId" },
        });
        expect(model.can("viewport.follow", { axisId: "x" })).toBe(true);
    });

    it("is refused on an axis with no extent to follow", () => {
        const model = createChartModel({
            ...DOCUMENT,
            viewport: { x: [0, 10] },
        });
        expect(model.run("viewport.follow", { axisId: "x" })).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/axisId" },
        });
    });

    it("is document state: saved, loaded, validated and in the schema", () => {
        const document: ChartDocument = {
            ...DOCUMENT,
            viewport: { x: [10, 20] },
            follow: ["x", "x", "y"],
        };
        expect(validateSchema(chartSchema, document)).toEqual([]);
        const model = createChartModel(document);
        // only a zoomed axis is listed, once
        expect(model.get("follow")).toEqual(["x"]);
        const saved = model.get("chart-json");
        expect(saved.follow).toEqual(["x"]);
        expect(createChartModel(saved).get("chart-json")).toEqual(saved);
        expect(() =>
            createChartModel({ ...DOCUMENT, follow: ["nope"] }),
        ).toThrow(ChartValidationError);
        expectTypeOf<FromSchema<typeof followSchema>>().toEqualTypeOf<
            NonNullable<ChartDocument["follow"]>
        >();
    });
});

describe("points.shift", () => {
    it("moves the focused point and the selection of one series, and lets go what falls before its start", () => {
        const model = createChartModel(DOCUMENT);
        model.run("selection.set", {
            points: [
                { seriesId: "a", index: 5 },
                { seriesId: "a", index: 250 },
                { seriesId: "b", index: 7 },
            ],
        });
        model.run("point.focus", { seriesId: "a", index: 120 });
        expect(model.run("points.shift", { seriesId: "a", by: -100 })).toEqual({
            ok: true,
            value: { seriesId: "a", by: -100, dropped: 1 },
        });
        expect(model.get("selection")).toEqual([
            { seriesId: "a", index: 150 },
            { seriesId: "b", index: 7 },
        ]);
        expect(model.get("focused-point")).toEqual({
            seriesId: "a",
            index: 20,
        });
        model.run("points.shift", { seriesId: "a", by: -21 });
        expect(model.get("focused-point")).toBeNull();
        // the focus goes up to the point's series: the walk goes on from there
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "a" });
        const state = model.get("chart-state");
        // nothing of the series to move: the same state
        model.run("points.shift", { seriesId: "c", by: -5 });
        expect(model.get("chart-state")).toBe(state);
        expect(
            model.run("points.shift", { seriesId: "z", by: 1 }),
        ).toMatchObject({ ok: false, error: { code: "not_found" } });
        expect(
            model.dispatch({
                command: "points.shift",
                payload: { seriesId: "a", by: 0.5 },
            }),
        ).toMatchObject({ ok: false, error: { code: "invalid_payload" } });
    });
});

describe("the stream commands' schemas equal their types", () => {
    it("viewport.follow and points.shift", () => {
        expectTypeOf<
            FromSchema<typeof viewportFollow.payloadSchema>
        >().toEqualTypeOf<PayloadOf<"viewport.follow">>();
        type Flat<T> = { [K in keyof T]: T[K] };
        expectTypeOf<
            FromSchema<typeof viewportFollow.resultSchema>
        >().toEqualTypeOf<Flat<ResultOf<"viewport.follow">>>();
        expectTypeOf<
            FromSchema<typeof pointsShift.payloadSchema>
        >().toEqualTypeOf<PayloadOf<"points.shift">>();
        expectTypeOf<
            FromSchema<typeof pointsShift.resultSchema>
        >().toEqualTypeOf<ResultOf<"points.shift">>();
        const names = createChartModel(DOCUMENT)
            .get("commands")
            .map((command) => command.name);
        expect(names).toContain("viewport.follow");
        expect(names).toContain("points.shift");
    });
});
