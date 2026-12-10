// `dispatch` takes untrusted JSON (a stored document, a server message, an assistant's tool
// call): the envelope and the payload of every command are validated, and nothing throws. The
// table below holds, for every command of the catalogue, a payload that applies and payloads
// that must be answered `invalid_payload`.
import { describe, expect, it } from "vitest";
import { COMMAND_DEFINITIONS } from "../../src/commands/catalogue.ts";
import type { CommandName } from "../../src/commands/command-types.ts";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { validateSchema } from "../../src/schema/validate-schema.ts";

/** A chart with something of everything: a brush, a zoom, a selection, a hidden series. */
function makeModel() {
    const data = createChartData();
    const x = Float64Array.from({ length: 100 }, (_, i) => i);
    data.set("a", { x, y: x });
    data.set("b", { x, y: x });
    return createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear" },
                { id: "y", dimension: "y", scale: "linear" },
                { id: "spare", dimension: "y", scale: "linear" },
            ],
            series: [
                { id: "a", kind: "line", xAxisId: "x", yAxisId: "y" },
                { id: "b", kind: "line", xAxisId: "x", yAxisId: "y" },
            ],
            viewport: { x: [10, 50] },
            brush: { ranges: [{ axisId: "x", range: [20, 30] }] },
            annotations: [
                { id: "target", kind: "line", axisId: "y", value: 50 },
            ],
        },
        { data },
    );
}

interface Row {
    /** a payload the command applies on the chart above */
    readonly valid: unknown;
    /** payloads its schema must refuse */
    readonly invalid: readonly unknown[];
    /** the command it needs run first (a move of the focus starts somewhere) */
    readonly after?: { readonly command: string; readonly payload: unknown };
}

const TABLE: { readonly [C in CommandName]: Row } = {
    "annotation.add": {
        valid: {
            annotation: {
                id: "goal",
                kind: "band",
                ranges: [{ axisId: "y", range: [40, 60] }],
                extent: true,
            },
            index: 0,
        },
        invalid: [
            {},
            { annotation: { id: "goal", kind: "line", axisId: "y" } },
            { annotation: { kind: "line", axisId: "y", value: 1 } },
            { annotation: { id: "", kind: "line", axisId: "y", value: 1 } },
            { annotation: { id: "goal", kind: "arrow" } },
            { annotation: { id: "goal", kind: "band", ranges: [] } },
            {
                annotation: {
                    id: "goal",
                    kind: "point",
                    values: { x: 1, y: 1 },
                    at: { seriesId: "a", index: 0 },
                },
            },
            { annotation: { id: "goal", kind: "point", values: { x: "1" } } },
            {
                annotation: { id: "goal", kind: "line", axisId: "y", value: 1 },
                index: -1,
            },
            {
                annotation: {
                    id: "goal",
                    kind: "line",
                    axisId: "y",
                    value: 1,
                    label: "Goal",
                },
            },
        ],
    },
    "annotation.set": {
        valid: {
            annotation: {
                id: "target",
                kind: "point",
                at: { seriesId: "a", index: 3 },
            },
        },
        invalid: [
            {},
            { annotationId: "target" },
            { annotation: { id: "target", kind: "line", value: 2 } },
            {
                annotation: {
                    id: "target",
                    kind: "line",
                    axisId: "y",
                    value: 1,
                },
                index: 0,
            },
        ],
    },
    "annotation.remove": {
        valid: { annotationId: "target" },
        invalid: [{}, { annotationId: "" }, { id: "target" }],
    },
    "chart.set": {
        valid: { timeZone: "UTC", weekStart: 7 },
        invalid: [
            { timeZone: 3 },
            { timeZone: "" },
            { zone: "UTC" },
            { weekStart: 0 },
            { weekStart: "monday" },
        ],
    },
    "axis.add": {
        valid: { id: "z", dimension: "y", scale: "log", nice: true },
        invalid: [
            {},
            { dimension: "z", scale: "linear" },
            { dimension: "x", scale: "cubic" },
            { dimension: "x", scale: "linear", extent: [0] },
            { dimension: "x", scale: "linear", extent: [0, 1, 2] },
            { dimension: "x", scale: "linear", tickCount: 0 },
            { dimension: "x", scale: "linear", bandPadding: 2 },
            { dimension: "x", scale: "linear", colour: "red" },
            { dimension: "x", scale: "linear", id: "" },
        ],
    },
    "axis.set": {
        valid: { axisId: "y", nice: true, extent: null, tickCount: 5 },
        invalid: [
            {},
            { nice: true },
            { axisId: "y", scale: null },
            { axisId: "y", dimension: "x" },
            { axisId: "y", id: "other" },
            { axisId: "y", nice: "yes" },
            { axisId: "y", extent: ["a", "b"] },
            { axisId: "y", categories: [1, 2] },
            { axisId: "y", stackOffset: "zigzag" },
            { axisId: 7 },
        ],
    },
    "axis.remove": {
        valid: { axisId: "spare" },
        invalid: [{}, { axisId: "" }, { axisId: ["spare"] }, { id: "spare" }],
    },
    "series.add": {
        valid: { kind: "bar", xAxisId: "x", yAxisId: "y", index: 0 },
        invalid: [
            {},
            { kind: "pie", xAxisId: "x", yAxisId: "y" },
            { kind: "line", xAxisId: "", yAxisId: "y" },
            { kind: "line", xAxisId: "x", yAxisId: "y", index: -1 },
            { kind: "line", xAxisId: "x", yAxisId: "y", index: 1.5 },
            { kind: "line", xAxisId: "x", yAxisId: "y", curve: "wavy" },
            { kind: "line", xAxisId: "x", yAxisId: "y", data: [1, 2] },
            { kind: "line", xAxisId: "x", yAxisId: "y", hidden: 0 },
        ],
    },
    "series.set": {
        valid: { seriesId: "a", kind: "area", curve: "monotone", stack: null },
        invalid: [
            {},
            { kind: "area" },
            { seriesId: "a", kind: null },
            { seriesId: "a", xAxisId: null },
            { seriesId: "a", hidden: true },
            { seriesId: "a", id: "b" },
            { seriesId: "a", connectGaps: "no" },
            { seriesId: "a", orientation: "diagonal" },
        ],
    },
    "series.move": {
        valid: { seriesId: "b", index: 0 },
        invalid: [
            {},
            { seriesId: "b" },
            { seriesId: "b", index: -1 },
            { seriesId: "b", index: "0" },
            { seriesId: "b", index: 0, before: "a" },
        ],
    },
    "series.remove": {
        valid: { seriesId: "b" },
        invalid: [{}, { seriesId: 3 }, { seriesId: "b", force: true }],
    },
    "series.hide": {
        valid: { seriesId: "a" },
        invalid: [{}, { seriesId: null }, { seriesId: "" }, { id: "a" }],
    },
    "series.show": {
        valid: { seriesId: "a" },
        invalid: [{}, { seriesId: {} }, { seriesId: "a", extra: 1 }],
    },
    "series.toggle": {
        valid: { seriesId: "a" },
        invalid: [{}, { seriesId: [] }, { seriesIds: ["a"] }],
    },
    "viewport.zoom": {
        valid: { axisId: "x", domain: [20, 40] },
        invalid: [
            {},
            { axisId: "x" },
            { axisId: "x", domain: [20] },
            { axisId: "x", domain: [20, "40"] },
            { axisId: "x", domain: [20, 40], factor: 2, around: 1 },
            { axisId: "x", factor: 0, around: 1 },
            { axisId: "x", factor: 2 },
            { axisId: "x", domain: [Number.NaN, 1] },
            { axisId: "x", domain: [0, Number.POSITIVE_INFINITY] },
        ],
    },
    "viewport.pan": {
        valid: { axisId: "x", by: 5 },
        invalid: [{}, { axisId: "x" }, { axisId: "x", by: "5" }, { by: 5 }],
    },
    "viewport.fit": {
        valid: { ranges: [{ axisId: "y", range: [10, 20] }] },
        invalid: [
            {},
            { ranges: [] },
            { ranges: [{ axisId: "y" }] },
            { ranges: [{ axisId: "y", range: [1, 2], extra: 1 }] },
            { to: "selection" },
            { to: "brush", ranges: [{ axisId: "y", range: [10, 20] }] },
            { ranges: "all" },
        ],
    },
    "viewport.reset": {
        valid: { axisId: "x" },
        invalid: [{ axisId: 1 }, { axisId: "" }, { axis: "x" }],
    },
    "viewport.follow": {
        valid: { axisId: "x" },
        invalid: [{}, { axisId: "x", follow: "yes" }, { follow: true }],
    },
    "brush.set": {
        valid: {
            ranges: [
                { axisId: "x", range: [1, 2] },
                { axisId: "y", range: [3, 4] },
            ],
        },
        invalid: [
            {},
            { ranges: [] },
            { axisId: "x", range: [1, 2] },
            { ranges: [{ axisId: "x", range: [1] }] },
            { ranges: [{ axisId: "", range: [1, 2] }] },
            { ranges: [{ range: [1, 2] }] },
            { ranges: { x: [1, 2] } },
        ],
    },
    "brush.clear": { valid: {}, invalid: [{ axisId: "x" }] },
    "selection.set": {
        valid: { points: [{ seriesId: "a", index: 1 }] },
        invalid: [
            {},
            { points: [{ seriesId: "a" }] },
            { points: [{ seriesId: "a", index: -1 }] },
            { points: [{ seriesId: "a", index: 1.5 }] },
            { points: [{ seriesId: "a", index: 1, x: 3 }] },
            { points: { seriesId: "a", index: 1 } },
        ],
    },
    "selection.add": {
        valid: { points: [{ seriesId: "b", index: 2 }] },
        invalid: [{}, { points: [null] }, { points: ["a.1"] }],
    },
    "selection.remove": {
        valid: { points: [{ seriesId: "a", index: 1 }] },
        invalid: [{}, { points: [{ index: 1 }] }, { points: "a.1" }],
    },
    "selection.toggle": {
        valid: { points: [{ seriesId: "b", index: 3 }] },
        invalid: [
            {},
            { points: [{ seriesId: "b", index: -1 }] },
            { points: [{ seriesId: "b", index: 3, y: 1 }] },
        ],
    },
    "selection.clear": { valid: {}, invalid: [{ points: [] }] },
    "point.focus": {
        valid: { seriesId: "a", index: 0 },
        invalid: [
            {},
            { seriesId: "a" },
            { index: 0 },
            { seriesId: "a", index: "0" },
            { seriesId: "a", index: -3 },
        ],
    },
    "point.blur": { valid: {}, invalid: [{ seriesId: "a" }] },
    "series.focus": {
        valid: { seriesId: "a" },
        invalid: [{}, { seriesId: 3 }, { seriesId: "a", index: 0 }],
    },
    "focus.next": { valid: {}, invalid: [{ to: "next" }] },
    "focus.previous": { valid: {}, invalid: [{ wrap: true }] },
    "focus.first": {
        valid: { scope: "all" },
        invalid: [{ scope: "page" }, { scope: true }, { to: "next" }],
    },
    "focus.last": {
        valid: {},
        invalid: [{ scope: "everything" }, { level: "point" }],
    },
    "focus.page": {
        valid: { to: "previous" },
        invalid: [{}, { to: "forward" }, { to: "next", by: 2 }],
    },
    "focus.across": {
        valid: { to: "next" },
        invalid: [{}, { to: "up" }, { to: 1 }],
    },
    "focus.in": { valid: {}, invalid: [{ seriesId: "a" }] },
    "focus.out": {
        valid: {},
        invalid: [{ levels: 2 }],
        after: { command: "series.focus", payload: { seriesId: "a" } },
    },
    "points.shift": {
        valid: { seriesId: "a", by: -3 },
        invalid: [
            {},
            { seriesId: "a" },
            { seriesId: "a", by: 0.5 },
            { seriesId: "a", by: "-3" },
        ],
    },
    batch: {
        valid: {
            commands: [
                { command: "series.hide", payload: { seriesId: "a" } },
                { command: "brush.clear" },
            ],
        },
        invalid: [
            {},
            { commands: "series.hide" },
            { commands: [{ payload: {} }] },
            { commands: [{ command: "" }] },
            { commands: [{ command: "brush.clear", transient: true }] },
            { commands: [null] },
        ],
    },
};

/** What is never an object payload, whatever the command. */
const NOT_PAYLOADS: readonly unknown[] = [
    null,
    42,
    "a string",
    true,
    [],
    [{ seriesId: "a" }],
];

describe("dispatch: the whole catalogue", () => {
    it("the table covers every command, and nothing else", () => {
        expect(Object.keys(TABLE).sort()).toEqual(
            [...COMMAND_DEFINITIONS.keys()].sort(),
        );
    });

    for (const [name, row] of Object.entries(TABLE)) {
        describe(name, () => {
            it("applies a valid payload, and its result matches its result schema", () => {
                const model = makeModel();
                if (row.after) model.dispatch(row.after);
                const result = model.dispatch({
                    command: name,
                    payload: row.valid,
                });
                expect(result).toMatchObject({ ok: true });
                const definition = COMMAND_DEFINITIONS.get(name as CommandName);
                expect(
                    validateSchema(
                        definition?.resultSchema ?? {},
                        result.ok ? result.value : undefined,
                    ),
                ).toEqual([]);
                // and the state it leaves is a valid document
                expect(() =>
                    createChartModel(model.get("chart-json")),
                ).not.toThrow();
            });

            it("answers a payload that is not its shape with invalid_payload, and changes nothing", () => {
                for (const payload of [...row.invalid, ...NOT_PAYLOADS]) {
                    const model = makeModel();
                    const before = model.get("chart-state");
                    let result: ReturnType<typeof model.dispatch> | undefined;
                    expect(() => {
                        result = model.dispatch({ command: name, payload });
                    }, JSON.stringify(payload)).not.toThrow();
                    expect(result, JSON.stringify(payload)).toMatchObject({
                        ok: false,
                        error: { code: "invalid_payload" },
                    });
                    expect(
                        !result?.ok && result?.error.issues?.length,
                    ).toBeGreaterThan(0);
                    expect(model.get("chart-state")).toBe(before);
                    // `run`, `can` and `check` validate the same way; their paths are
                    // from the payload, where `dispatch` points into the envelope
                    expect(model.can(name as never, payload as never)).toBe(
                        false,
                    );
                    const checked = model.check(
                        name as never,
                        payload as never,
                    );
                    expect(model.run(name as never, payload as never)).toEqual(
                        checked,
                    );
                    const fromPayload = (path: string | undefined) =>
                        path === "/payload" ? "/" : path?.slice(8);
                    expect(checked).toMatchObject({
                        ok: false,
                        error: {
                            code: "invalid_payload",
                            path: fromPayload(
                                result?.ok ? undefined : result?.error.path,
                            ),
                        },
                    });
                    expect(
                        !result?.ok &&
                            result?.error.path?.startsWith("/payload"),
                    ).toBe(true);
                }
            });
        });
    }

    it("a command with no required field runs without a payload; the others say what is missing", () => {
        for (const [name, definition] of COMMAND_DEFINITIONS) {
            const result = makeModel().dispatch({ command: name });
            const required =
                (definition.payloadSchema.required ?? []).length > 0 ||
                (definition.payloadIssues?.({}) ?? []).length > 0;
            if (required) {
                expect(result, name).toMatchObject({
                    ok: false,
                    error: { code: "invalid_payload" },
                });
            } else if (name === "focus.out") {
                // nothing is wrong with the payload: the focus is on the chart already
                expect(result, name).toMatchObject({
                    ok: false,
                    error: { code: "refused" },
                });
            } else {
                expect(result, name).toMatchObject({ ok: true });
            }
        }
    });
});

describe("dispatch: the envelope", () => {
    it("refuses anything that is not { command, payload?, transient? }", () => {
        const model = makeModel();
        const before = model.get("chart-state");
        const circular: Record<string, unknown> = { command: "brush.clear" };
        circular.self = circular;
        const envelopes: unknown[] = [
            undefined,
            null,
            0,
            "series.hide",
            [],
            ["series.hide", { seriesId: "a" }],
            {},
            { payload: { seriesId: "a" } },
            { command: 3 },
            { command: "" },
            { command: null, payload: {} },
            { command: "brush.clear", transient: "yes" },
            { command: "brush.clear", meta: { source: "x" } },
            { name: "brush.clear" },
            circular,
            () => "brush.clear",
            Symbol("command"),
            new Date(),
        ];
        for (const envelope of envelopes) {
            let result: ReturnType<typeof model.dispatch> | undefined;
            expect(() => {
                result = model.dispatch(envelope);
            }).not.toThrow();
            expect(result).toMatchObject({
                ok: false,
                error: { code: "invalid_payload" },
            });
            expect(!result?.ok && result?.error.message).toMatch(/^envelope /);
        }
        expect(model.get("chart-state")).toBe(before);
    });

    it("answers an unknown command, and the names an object carries without being commands", () => {
        const model = makeModel();
        for (const command of [
            "series.explode",
            "camera.set",
            "constructor",
            "toString",
            "__proto__",
            "hasOwnProperty",
            "SERIES.HIDE",
            " series.hide",
        ]) {
            expect(model.dispatch({ command, payload: {} }), command).toEqual({
                ok: false,
                error: {
                    code: "unknown_command",
                    message: `No command "${command}"`,
                    path: "/command",
                },
            });
            expect(model.can(command as never, {} as never)).toBe(false);
        }
    });

    it("carries `transient` from the envelope and `meta` from the caller to listeners", () => {
        const model = makeModel();
        const seen: unknown[] = [];
        model.subscribe((event) =>
            seen.push([event.command, event.transient, event.meta]),
        );
        model.dispatch(
            {
                command: "viewport.pan",
                payload: { axisId: "x", by: 1 },
                transient: true,
            },
            { meta: { source: "socket" } },
        );
        expect(seen).toEqual([["viewport.pan", true, { source: "socket" }]]);
    });

    it("a batch of untrusted commands validates each one, and reports where it failed", () => {
        const model = makeModel();
        const before = model.get("chart-state");
        expect(
            model.dispatch({
                command: "batch",
                payload: {
                    commands: [
                        { command: "series.hide", payload: { seriesId: "a" } },
                        { command: "viewport.pan", payload: { axisId: "x" } },
                    ],
                },
            }),
        ).toMatchObject({
            ok: false,
            error: {
                code: "invalid_payload",
                path: "/payload/commands/1/payload/by",
            },
        });
        expect(
            model.dispatch({
                command: "batch",
                payload: { commands: [{ command: "series.explode" }] },
            }),
        ).toMatchObject({ ok: false, error: { code: "unknown_command" } });
        expect(model.get("chart-state")).toBe(before);
    });

    it("payload keys an object inherits are not taken for fields", () => {
        const model = makeModel();
        const payload = JSON.parse('{"seriesId":"a","__proto__":{"x":1}}');
        expect(
            model.dispatch({ command: "series.hide", payload }),
        ).toMatchObject({ ok: false, error: { code: "invalid_payload" } });
    });
});
