// The order of the bus (guidelines, architecture/model-api.md): the lookup, the payload's schema,
// the middleware chain, the schema again when a middleware rewrote the payload, the command. And
// where an error points: into what the caller gave (`run`: the payload; `dispatch`: the envelope).
import { describe, expect, it } from "vitest";
import { createChartModel } from "../../src/model/create-chart-model.ts";

function makeModel() {
    return createChartModel({
        version: 1,
        axes: [
            { id: "x", dimension: "x", scale: "linear", extent: [0, 100] },
            { id: "y", dimension: "y", scale: "linear", extent: [0, 100] },
        ],
        series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
    });
}

describe("the bus validates before the middleware", () => {
    it("a middleware never sees a payload that is not the command's shape", () => {
        const model = makeModel();
        const seen: unknown[] = [];
        model.use((context, next) => {
            seen.push(context.payload);
            if (context.command === "selection.set") {
                // would throw on a payload without `points`
                context.payload.points.map((point) => point.seriesId);
            }
            return next();
        });
        for (const payload of [null, 42, {}, { points: "all" }]) {
            expect(
                model.run("selection.set", payload as never),
                JSON.stringify(payload),
            ).toMatchObject({ ok: false, error: { code: "invalid_payload" } });
            expect(
                model.dispatch({ command: "selection.set", payload }),
                JSON.stringify(payload),
            ).toMatchObject({ ok: false, error: { code: "invalid_payload" } });
        }
        expect(seen).toEqual([]);
    });

    it("an unknown command never reaches the middleware", () => {
        const model = makeModel();
        let calls = 0;
        model.use((_context, next) => {
            calls++;
            return next();
        });
        expect(model.run("series.explode" as never, {} as never)).toMatchObject(
            { ok: false, error: { code: "unknown_command" } },
        );
        expect(calls).toBe(0);
    });

    it("a payload a middleware rewrote is validated again", () => {
        const model = makeModel();
        model.use((context, next) => {
            if (context.command === "series.hide") {
                context.payload = { seriesId: 3 } as never;
            }
            return next();
        });
        expect(model.run("series.hide", { seriesId: "a" })).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/seriesId" },
        });
        expect(model.is("series-hidden", { seriesId: "a" })).toBe(false);
    });

    it("the steps of a batch are validated before the middleware sees them", () => {
        const model = makeModel();
        const seen: string[] = [];
        model.use((context, next) => {
            seen.push(context.command);
            if (context.command === "viewport.pan")
                context.payload.by.toFixed();
            return next();
        });
        expect(
            model.run("batch", {
                commands: [
                    { command: "series.hide", payload: { seriesId: "a" } },
                    { command: "viewport.pan", payload: { axisId: "x" } },
                ] as never,
            }),
        ).toMatchObject({
            ok: false,
            error: {
                code: "invalid_payload",
                path: "/commands/1/payload/by",
            },
        });
        expect(seen).toEqual(["batch", "series.hide"]);
    });
});

describe("a dry run carries the same options as a run", () => {
    it("`can` and `check` give middleware the meta and the transient flag", () => {
        const model = makeModel();
        const seen: unknown[] = [];
        model.use((context, next) => {
            seen.push([context.dryRun, context.transient, context.meta]);
            return context.meta.locked === true
                ? { ok: false, error: { code: "vetoed", message: "Locked." } }
                : next();
        });
        expect(model.can("series.hide", { seriesId: "a" })).toBe(true);
        expect(
            model.can(
                "series.hide",
                { seriesId: "a" },
                { meta: { locked: true } },
            ),
        ).toBe(false);
        expect(
            model.check(
                "series.hide",
                { seriesId: "a" },
                { transient: true, meta: { locked: true } },
            ),
        ).toMatchObject({ ok: false, error: { code: "vetoed" } });
        expect(seen).toEqual([
            [true, false, {}],
            [true, false, { locked: true }],
            [true, true, { locked: true }],
        ]);
        expect(model.is("series-hidden", { seriesId: "a" })).toBe(false);
    });
});

describe("where an error points", () => {
    const hide = (seriesId: unknown) => ({
        command: "series.hide",
        payload: { seriesId },
    });

    it("`run`, `can` and `check`: a JSON Pointer into the payload", () => {
        const model = makeModel();
        const path = (command: string, payload: unknown) => {
            const result = model.check(command as never, payload as never);
            expect(model.run(command as never, payload as never)).toEqual(
                result,
            );
            return result.ok ? "ok" : [result.error.code, result.error.path];
        };
        expect(path("series.hide", null)).toEqual(["invalid_payload", "/"]);
        expect(path("series.hide", { seriesId: 3 })).toEqual([
            "invalid_payload",
            "/seriesId",
        ]);
        expect(path("series.hide", { seriesId: "zz" })).toEqual([
            "not_found",
            "/seriesId",
        ]);
        expect(path("series.explode", {})).toEqual([
            "unknown_command",
            undefined,
        ]);
        expect(path("batch", { commands: [hide("a"), hide(3)] })).toEqual([
            "invalid_payload",
            "/commands/1/payload/seriesId",
        ]);
        expect(path("batch", { commands: [hide("a"), hide("zz")] })).toEqual([
            "not_found",
            "/commands/1/payload/seriesId",
        ]);
        expect(
            path("batch", {
                commands: [{ command: "series.hide", payload: 7 }],
            }),
        ).toEqual(["invalid_payload", "/commands/0/payload"]);
        expect(
            path("batch", { commands: [{ command: "series.explode" }] }),
        ).toEqual(["unknown_command", "/commands/0/command"]);
        expect(
            path("batch", {
                commands: [{ command: "batch", payload: { commands: [] } }],
            }),
        ).toEqual(["refused", "/commands/0/command"]);
    });

    it("`dispatch`: a JSON Pointer into the envelope", () => {
        const model = makeModel();
        const path = (envelope: unknown) => {
            const result = model.dispatch(envelope);
            return result.ok ? "ok" : [result.error.code, result.error.path];
        };
        const batch = (...commands: unknown[]) => ({
            command: "batch",
            payload: { commands },
        });
        expect(path(null)).toEqual(["invalid_payload", "/"]);
        expect(path({ payload: {} })).toEqual(["invalid_payload", "/command"]);
        expect(path({ command: "brush.clear", transient: 1 })).toEqual([
            "invalid_payload",
            "/transient",
        ]);
        expect(path({ command: "brush.clear", meta: {} })).toEqual([
            "invalid_payload",
            "/meta",
        ]);
        expect(path({ command: "series.explode" })).toEqual([
            "unknown_command",
            "/command",
        ]);
        expect(path({ command: "series.hide", payload: null })).toEqual([
            "invalid_payload",
            "/payload",
        ]);
        expect(path({ command: "series.hide", payload: [] })).toEqual([
            "invalid_payload",
            "/payload",
        ]);
        expect(path(hide(3))).toEqual(["invalid_payload", "/payload/seriesId"]);
        expect(path(hide("zz"))).toEqual(["not_found", "/payload/seriesId"]);
        expect(path(batch(hide("a"), hide(3)))).toEqual([
            "invalid_payload",
            "/payload/commands/1/payload/seriesId",
        ]);
        expect(path(batch(hide("a"), hide("zz")))).toEqual([
            "not_found",
            "/payload/commands/1/payload/seriesId",
        ]);
        expect(path(batch({ command: "series.hide", payload: 7 }))).toEqual([
            "invalid_payload",
            "/payload/commands/0/payload",
        ]);
        expect(path(batch({ command: "series.explode" }))).toEqual([
            "unknown_command",
            "/payload/commands/0/command",
        ]);
        expect(path(batch({ command: "batch" }))).toEqual([
            "refused",
            "/payload/commands/0/command",
        ]);
        expect(path(batch({ payload: {} }))).toEqual([
            "invalid_payload",
            "/payload/commands/0/command",
        ]);
    });

    it("the issues of an invalid payload point the same way as its path", () => {
        const model = makeModel();
        const result = model.dispatch({
            command: "batch",
            payload: { commands: [hide(3)] },
        });
        expect(!result.ok && result.error.issues).toEqual([
            expect.objectContaining({
                path: "/payload/commands/0/payload/seriesId",
            }),
        ]);
    });
});

describe("the two forms of a zoom and of a fit, over every subset of their fields", () => {
    /** Every way to give `fields`: each left out, given, or given as `undefined`. */
    function subsets(
        fields: Readonly<Record<string, unknown>>,
    ): { payload: Record<string, unknown>; given: string[] }[] {
        let all: { payload: Record<string, unknown>; given: string[] }[] = [
            { payload: {}, given: [] },
        ];
        for (const [field, value] of Object.entries(fields)) {
            all = all.flatMap(({ payload, given }) => [
                { payload, given },
                { payload: { ...payload, [field]: undefined }, given },
                {
                    payload: { ...payload, [field]: value },
                    given: [...given, field],
                },
            ]);
        }
        return all;
    }

    function expectForms(
        command: "viewport.zoom" | "viewport.fit",
        base: Record<string, unknown>,
        fields: Readonly<Record<string, unknown>>,
        forms: readonly string[],
        prepare: (model: ReturnType<typeof makeModel>) => void = () => {},
    ) {
        for (const { payload, given } of subsets(fields)) {
            const model = makeModel();
            prepare(model);
            const input = { ...base, ...payload };
            const label = `${command} ${JSON.stringify(given)} ${Object.keys(payload)}`;
            const before = model.get("chart-state");
            const checked = model.check(command, input as never);
            expect(model.get("chart-state"), label).toBe(before);
            expect(model.can(command, input as never), label).toBe(checked.ok);
            const viaJson = model.dispatch(
                JSON.parse(JSON.stringify({ command, payload: input })),
            );
            if (forms.includes(given.join("+"))) {
                expect(checked, label).toMatchObject({ ok: true });
                expect(viaJson, label).toMatchObject({ ok: true });
            } else {
                expect(checked, label).toMatchObject({
                    ok: false,
                    error: {
                        code: "invalid_payload",
                        path: expect.stringMatching(/^\/\w+$/),
                    },
                });
                expect(viaJson, label).toMatchObject({
                    ok: false,
                    error: {
                        code: "invalid_payload",
                        path: expect.stringMatching(/^\/payload\/\w+$/),
                    },
                });
                expect(model.get("chart-state"), label).toBe(before);
            }
        }
    }

    it("a zoom is a domain, or a factor with around, and nothing else", () => {
        expectForms(
            "viewport.zoom",
            { axisId: "x" },
            { domain: [10, 20], factor: 0.5, around: 50 },
            ["domain", "factor+around"],
        );
    });

    it("a fit is ranges, or to the brush, and nothing else", () => {
        expectForms(
            "viewport.fit",
            {},
            { ranges: [{ axisId: "x", range: [10, 20] }], to: "brush" },
            ["ranges", "to"],
            (model) => {
                model.run("brush.set", {
                    ranges: [{ axisId: "x", range: [30, 40] }],
                });
            },
        );
    });

    it("a field given as `undefined` is a field left out", () => {
        const model = makeModel();
        expect(
            model.run("viewport.fit", {
                ranges: [{ axisId: "x", range: [10, 20] }],
                to: undefined,
            } as never),
        ).toMatchObject({
            ok: true,
            value: { axes: [{ axisId: "x", domain: [10, 20] }] },
        });
        expect(
            model.run("viewport.zoom", {
                axisId: "x",
                domain: undefined,
                factor: 0.5,
                around: 15,
            } as never),
        ).toMatchObject({
            ok: true,
            value: { axisId: "x", domain: [12.5, 17.5] },
        });
    });
});

describe("an invalid payload's message", () => {
    it("names the same place as its path, in a batch that came by `dispatch` too", () => {
        const model = makeModel();
        const result = model.dispatch({
            command: "batch",
            payload: {
                commands: [
                    { command: "series.hide", payload: { seriesId: 3 } },
                ],
            },
        });
        expect(result).toMatchObject({
            ok: false,
            error: { path: "/payload/commands/0/payload/seriesId" },
        });
        expect(!result.ok && result.error.message).toMatch(
            /^\/payload\/commands\/0\/payload\/seriesId /,
        );
    });
});

describe("what a middleware does to the payload (Issue #33)", () => {
    it("a payload a middleware changed in place is validated again", () => {
        const model = makeModel();
        model.use((context, next) => {
            if (context.command === "series.hide") {
                (context.payload as { seriesId: unknown }).seriesId = 3;
            }
            return next();
        });
        expect(model.run("series.hide", { seriesId: "a" })).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/seriesId" },
        });
        expect(
            model.dispatch({
                command: "series.hide",
                payload: { seriesId: "a" },
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/payload/seriesId" },
        });
        expect(model.is("series-hidden", { seriesId: "a" })).toBe(false);
    });

    it("a step changed in place inside a batch points at the step", () => {
        const model = makeModel();
        model.use((context, next) => {
            if (context.command === "viewport.pan") {
                (context.payload as { by: unknown }).by = "far";
            }
            return next();
        });
        expect(
            model.run("batch", {
                commands: [
                    { command: "series.hide", payload: { seriesId: "a" } },
                    {
                        command: "viewport.pan",
                        payload: { axisId: "x", by: 1 },
                    },
                ],
            }),
        ).toMatchObject({
            ok: false,
            error: {
                code: "invalid_payload",
                path: "/commands/1/payload/by",
            },
        });
        expect(model.is("series-hidden", { seriesId: "a" })).toBe(false);
    });
});

describe("a middleware's error inside a batch", () => {
    it("keeps the step's index in its path", () => {
        const model = makeModel();
        model.use((context, next) => {
            if (context.command === "viewport.pan") throw new Error("boom");
            return next();
        });
        const commands = [
            { command: "series.hide", payload: { seriesId: "a" } },
            { command: "viewport.pan", payload: { axisId: "x", by: 1 } },
        ] as const;
        expect(model.run("batch", { commands: [...commands] })).toEqual({
            ok: false,
            error: {
                code: "middleware_error",
                message: "boom",
                path: "/commands/1",
            },
        });
        expect(
            model.dispatch({ command: "batch", payload: { commands } }),
        ).toMatchObject({
            ok: false,
            error: { code: "middleware_error", path: "/payload/commands/1" },
        });
        expect(model.is("series-hidden", { seriesId: "a" })).toBe(false);
    });

    it("a step a middleware answered without running points there too; a command alone has no path", () => {
        const model = makeModel();
        model.use((context, next) =>
            context.command === "series.show"
                ? { ok: true, value: null }
                : next(),
        );
        expect(
            model.run("batch", {
                commands: [
                    { command: "series.hide", payload: { seriesId: "a" } },
                    { command: "series.show", payload: { seriesId: "a" } },
                ],
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "middleware_error", path: "/commands/1" },
        });
        const alone = model.run("series.show", { seriesId: "a" });
        expect(!alone.ok && alone.error.code).toBe("middleware_error");
        expect(!alone.ok && "path" in alone.error).toBe(false);
    });
});

describe("the read verbs have no side effects", () => {
    it("`can` and `check` never call the app's createId; `run` does", () => {
        let calls = 0;
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [],
            },
            {
                createId: (kind) => {
                    calls++;
                    return `${kind}-app-${calls}`;
                },
            },
        );
        const series = { kind: "line", xAxisId: "x", yAxisId: "y" } as const;
        const axis = { dimension: "y", scale: "log" } as const;
        expect(model.can("series.add", series)).toBe(true);
        expect(model.check("axis.add", axis)).toMatchObject({
            ok: true,
            value: { id: "axis-1" },
        });
        expect(
            model.check("batch", {
                commands: [{ command: "series.add", payload: series }],
            }).ok,
        ).toBe(true);
        expect(calls).toBe(0);
        expect(model.run("series.add", series)).toMatchObject({
            ok: true,
            value: { id: "series-app-1" },
        });
        expect(calls).toBe(1);
    });
});

describe("listeners get the payload a command ran with", () => {
    it("a middleware's replacement, not the caller's payload", () => {
        const model = makeModel();
        model.use((context, next) => {
            if (context.command === "viewport.zoom") {
                context.payload = { ...context.payload, domain: [20, 40] };
            }
            return next();
        });
        const payloads: unknown[] = [];
        model.subscribe((event) => payloads.push(event.payload));
        expect(
            model.run("viewport.zoom", { axisId: "x", domain: [10, 90] }).ok,
        ).toBe(true);
        expect(model.get("viewport")).toEqual({ x: [20, 40] });
        expect(payloads).toEqual([{ axisId: "x", domain: [20, 40] }]);
    });

    it("a batch step's replacement, in the batch event's steps", () => {
        const model = makeModel();
        model.use((context, next) => {
            if (context.command === "viewport.zoom") {
                context.payload = { ...context.payload, domain: [20, 40] };
            }
            return next();
        });
        const steps: unknown[] = [];
        model.subscribe((event) => {
            for (const step of event.commands ?? []) steps.push(step.payload);
        });
        expect(
            model.run("batch", {
                commands: [
                    {
                        command: "viewport.zoom",
                        payload: { axisId: "x", domain: [10, 90] },
                    },
                ],
            }).ok,
        ).toBe(true);
        expect(model.get("viewport")).toEqual({ x: [20, 40] });
        expect(steps).toEqual([{ axisId: "x", domain: [20, 40] }]);
    });
});
