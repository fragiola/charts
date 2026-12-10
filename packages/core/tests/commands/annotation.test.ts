// Annotations (Issue #64): reference lines, bands, regions and point notes are document state,
// changed by `annotation.add`, `annotation.set` and `annotation.remove`, restored by
// `restoreCommands` and saved with the document.
import { describe, expect, it } from "vitest";
import { restoreCommands } from "../../src/commands/restore-commands.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { validateChart } from "../../src/model/validate-chart.ts";
import { createFixture, DOCUMENT } from "../fixtures/chart.ts";

const TARGET = {
    id: "target",
    kind: "line",
    axisId: "y",
    value: 8,
} as const;
const FORECAST = {
    id: "forecast",
    kind: "band",
    ranges: [{ axisId: "x", range: [800_000, 999_000] }],
} as const;
const PEAK = {
    id: "peak",
    kind: "point",
    at: { seriesId: "a", index: 31 },
} as const;

describe("the annotation commands", () => {
    it("add, set and remove an annotation, and get lists them in order", () => {
        const { model } = createFixture();
        expect(model.get("annotations")).toEqual([]);
        expect(model.run("annotation.add", { annotation: TARGET })).toEqual({
            ok: true,
            value: TARGET,
        });
        model.run("annotation.add", { annotation: FORECAST, index: 0 });
        model.run("annotation.add", { annotation: PEAK });
        expect(model.get("annotations").map((entry) => entry.id)).toEqual([
            "forecast",
            "target",
            "peak",
        ]);
        const moved = { ...TARGET, value: 9, extent: true };
        expect(model.run("annotation.set", { annotation: moved }).ok).toBe(
            true,
        );
        expect(model.get("annotations")[1]).toEqual(moved);
        // a kind may change too
        const note = { id: "target", kind: "point", values: { x: 0, y: 9 } };
        expect(
            model.run("annotation.set", { annotation: note as never }).ok,
        ).toBe(true);
        expect(model.get("annotations")[1]).toEqual(note);
        expect(
            model.run("annotation.remove", { annotationId: "forecast" }),
        ).toEqual({ ok: true, value: { annotationId: "forecast" } });
        expect(model.get("annotations").map((entry) => entry.id)).toEqual([
            "target",
            "peak",
        ]);
        // frozen, as every state
        expect(Object.isFrozen(model.get("annotations")[0])).toBe(true);
    });

    it("an annotation that changes nothing commits the same state", () => {
        const { model } = createFixture();
        model.run("annotation.add", { annotation: TARGET });
        const before = model.get("chart-state");
        expect(model.run("annotation.set", { annotation: TARGET }).ok).toBe(
            true,
        );
        expect(model.get("chart-state")).toBe(before);
    });

    it("is refused for an unknown axis or series, a taken id or an unknown one", () => {
        const { model } = createFixture();
        model.run("annotation.add", { annotation: TARGET });
        const before = model.get("chart-state");
        expect(
            model.run("annotation.add", {
                annotation: { ...TARGET, id: "other", axisId: "nope" },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/annotation/axisId" },
        });
        expect(
            model.run("annotation.add", {
                annotation: {
                    ...FORECAST,
                    ranges: [{ axisId: "nope", range: [0, 1] }],
                },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/annotation/ranges/0/axisId" },
        });
        expect(
            model.run("annotation.add", {
                annotation: { ...PEAK, at: { seriesId: "nope", index: 0 } },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/annotation/at/seriesId" },
        });
        expect(
            model.run("annotation.add", {
                annotation: { id: "note", kind: "point", values: { x: 1 } },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/annotation/values" },
        });
        expect(
            model.run("annotation.add", {
                annotation: {
                    ...FORECAST,
                    ranges: [
                        { axisId: "x", range: [0, 1] },
                        { axisId: "x", range: [2, 3] },
                    ],
                },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/annotation/ranges/1/axisId" },
        });
        expect(
            model.run("annotation.add", { annotation: TARGET }),
        ).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/annotation/id" },
        });
        expect(
            model.run("annotation.set", {
                annotation: { ...TARGET, id: "nope" },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/annotation/id" },
        });
        expect(
            model.run("annotation.set", {
                annotation: { ...TARGET, axisId: "nope" },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/annotation/axisId" },
        });
        expect(
            model.run("annotation.remove", { annotationId: "nope" }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/annotationId" },
        });
        expect(model.get("chart-state")).toBe(before);
    });

    it("a removed series takes its point notes; an annotated axis is not removed", () => {
        const { model } = createFixture();
        model.run("annotation.add", { annotation: PEAK });
        model.run("annotation.add", { annotation: TARGET });
        expect(model.run("series.remove", { seriesId: "a" }).ok).toBe(true);
        expect(model.get("annotations")).toEqual([TARGET]);
        model.run("series.remove", { seriesId: "c" });
        expect(model.run("axis.remove", { axisId: "y" })).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/axisId" },
        });
        model.run("annotation.remove", { annotationId: "target" });
        expect(model.run("axis.remove", { axisId: "y" }).ok).toBe(true);
        // the last one removed: the field is gone, as in a document with none
        expect("annotations" in model.get("chart-state")).toBe(false);
    });
});

describe("annotations in the document", () => {
    it("round trips, and a document without any writes none", () => {
        const document: ChartDocument = {
            ...DOCUMENT,
            annotations: [TARGET, FORECAST, PEAK],
        };
        const json = createChartModel(document).get("chart-json");
        expect(json.annotations).toEqual(document.annotations);
        expect(createChartModel(json).get("chart-json")).toEqual(json);
        expect(
            "annotations" in createChartModel(DOCUMENT).get("chart-json"),
        ).toBe(false);
        expect(
            "annotations" in
                createChartModel({ ...DOCUMENT, annotations: [] }).get(
                    "chart-json",
                ),
        ).toBe(false);
    });

    it("validates its references and its shapes", () => {
        const paths = (annotations: unknown) =>
            validateChart({ ...DOCUMENT, annotations }).map(
                (issue) => issue.path,
            );
        expect(paths([TARGET, FORECAST, PEAK])).toEqual([]);
        expect(paths([TARGET, TARGET])).toEqual(["/annotations/1/id"]);
        expect(paths([{ ...TARGET, axisId: "z" }])).toEqual([
            "/annotations/0/axisId",
        ]);
        expect(
            paths([{ id: "n", kind: "point", values: { x: 1, "a/b": 2 } }]),
        ).toEqual(["/annotations/0/values/a~1b", "/annotations/0/values"]);
        expect(paths([{ id: "n", kind: "band", ranges: [] }])).toEqual([
            "/annotations/0/ranges",
        ]);
        expect(paths([{ ...TARGET, label: "Target" }])).not.toEqual([]);
        // one range or value per dimension: a second y axis has no place to go
        expect(
            paths([
                {
                    id: "r",
                    kind: "band",
                    ranges: [
                        { axisId: "y", range: [0, 1] },
                        { axisId: "y2", range: [0, 1] },
                    ],
                },
            ]),
        ).toEqual(["/annotations/0/ranges/1/axisId"]);
        expect(
            paths([{ id: "n", kind: "point", values: { x: 1, y: 2, y2: 3 } }]),
        ).toEqual(["/annotations/0/values/y2"]);
    });
});

describe("restoreCommands and annotations", () => {
    it("sets the changed ones in place, or removes and adds when the ids moved", () => {
        const { model } = createFixture();
        model.run("annotation.add", { annotation: TARGET });
        model.run("annotation.add", { annotation: FORECAST });
        const saved = model.get("chart-state");
        // a ChartState with them is a target; one without names none, and changes nothing
        expect(restoreCommands(saved, saved)).toEqual([]);
        model.run("annotation.set", { annotation: { ...TARGET, value: 2 } });
        expect(
            restoreCommands(model.get("chart-state"), {
                annotations: saved.annotations ?? [],
            }),
        ).toEqual([
            { command: "annotation.set", payload: { annotation: TARGET } },
        ]);
        model.run("annotation.remove", { annotationId: "target" });
        model.run("annotation.add", { annotation: PEAK });
        const commands = restoreCommands(model.get("chart-state"), {
            annotations: saved.annotations ?? [],
        });
        expect(commands.map((entry) => entry.command)).toEqual([
            "annotation.remove",
            "annotation.remove",
            "annotation.add",
            "annotation.add",
        ]);
        expect(model.run("batch", { commands }).ok).toBe(true);
        expect(model.get("annotations")).toEqual([TARGET, FORECAST]);
        // back to none
        const none = restoreCommands(model.get("chart-state"), {
            annotations: [],
        });
        model.run("batch", { commands: none });
        expect(model.get("annotations")).toEqual([]);
    });
});
