// The commands that build and edit a chart's descriptors: an assistant makes a chart from an
// empty document by commands alone, and every refusal says why.
import { describe, expect, it } from "vitest";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { validateChart } from "../../src/model/validate-chart.ts";
import { createFixture, DOCUMENT } from "../fixtures/chart.ts";

const EMPTY = { version: 1, axes: [], series: [] };

describe("building a chart by commands alone", () => {
    it("adds axes and series to an empty document, and the result is a valid document", () => {
        const model = createChartModel(EMPTY);
        const built = model.run("batch", {
            commands: [
                { command: "chart.set", payload: { timeZone: "UTC" } },
                {
                    command: "axis.add",
                    payload: { id: "month", dimension: "x", scale: "band" },
                },
                {
                    command: "axis.add",
                    payload: {
                        id: "sales",
                        dimension: "y",
                        scale: "linear",
                        nice: true,
                    },
                },
                {
                    command: "series.add",
                    payload: {
                        id: "north",
                        kind: "bar",
                        xAxisId: "month",
                        yAxisId: "sales",
                    },
                },
                {
                    command: "series.add",
                    payload: {
                        id: "south",
                        kind: "bar",
                        xAxisId: "month",
                        yAxisId: "sales",
                        stack: "all",
                    },
                },
                {
                    command: "axis.set",
                    payload: {
                        axisId: "month",
                        categories: ["Jan", "Feb"],
                        barMode: "stacked",
                    },
                },
            ],
        });
        expect(built.ok).toBe(true);
        const saved = model.get("chart-json");
        expect(validateChart(saved)).toEqual([]);
        expect(saved).toEqual({
            version: 1,
            timeZone: "UTC",
            axes: [
                {
                    id: "month",
                    dimension: "x",
                    scale: "band",
                    categories: ["Jan", "Feb"],
                    barMode: "stacked",
                },
                { id: "sales", dimension: "y", scale: "linear", nice: true },
            ],
            series: [
                {
                    id: "north",
                    kind: "bar",
                    xAxisId: "month",
                    yAxisId: "sales",
                    hidden: false,
                },
                {
                    id: "south",
                    kind: "bar",
                    xAxisId: "month",
                    yAxisId: "sales",
                    hidden: false,
                    stack: "all",
                },
            ],
            viewport: {},
            brush: null,
            selection: [],
            focusedPoint: null,
        });
        // what a command added loads again as a document
        expect(createChartModel(saved).get("chart-json")).toEqual(saved);
    });

    it("gives the ids a payload leaves out: the first free one, or the app's", () => {
        const model = createChartModel({
            version: 1,
            axes: [{ id: "axis-1", dimension: "x", scale: "linear" }],
            series: [],
        });
        const y = model.run("axis.add", { dimension: "y", scale: "linear" });
        expect(y.ok && y.value.id).toBe("axis-2");
        // a dry run takes no id
        expect(
            model.check("series.add", {
                kind: "line",
                xAxisId: "axis-1",
                yAxisId: "axis-2",
            }),
        ).toMatchObject({ ok: true, value: { id: "series-1" } });
        const line = model.run("series.add", {
            kind: "line",
            xAxisId: "axis-1",
            yAxisId: "axis-2",
        });
        expect(line.ok && line.value).toEqual({
            id: "series-1",
            kind: "line",
            xAxisId: "axis-1",
            yAxisId: "axis-2",
            hidden: false,
        });

        const ids = ["x", "x", "fresh"];
        const custom = createChartModel(
            {
                version: 1,
                axes: [{ id: "x", dimension: "x", scale: "linear" }],
                series: [],
            },
            { createId: () => ids.shift() ?? "x" },
        );
        // an id the app's `createId` gives that is taken is asked for again
        const added = custom.run("axis.add", { dimension: "y", scale: "log" });
        expect(added.ok && added.value.id).toBe("fresh");
        // and when it never gives a free one, the command is refused, not looped
        expect(
            custom.run("axis.add", { dimension: "y", scale: "log" }),
        ).toMatchObject({ ok: false, error: { code: "refused" } });
    });

    it("a document's generated ids never repeat the ones it gives", () => {
        const model = createChartModel({
            version: 1,
            axes: [
                { dimension: "x", scale: "linear" },
                { id: "axis-1", dimension: "y", scale: "linear" },
            ],
            series: [{ kind: "layout" }, { id: "series-1", kind: "layout" }],
        });
        expect(
            model
                .get("chart-state")
                .series.map((entry) => entry.id)
                .sort(),
        ).toEqual(["series-1", "series-2"]);
        expect(
            model
                .get("chart-state")
                .axes.map((axis) => axis.id)
                .sort(),
        ).toEqual(["axis-1", "axis-2"]);
    });
});

describe("axis commands", () => {
    it("axis.add refuses an id that exists and a document it would break", () => {
        const model = createChartModel(DOCUMENT);
        expect(
            model.check("axis.add", { id: "x", dimension: "x", scale: "time" }),
        ).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/id" },
        });
        expect(
            model.check("axis.add", {
                id: "log",
                dimension: "y",
                scale: "log",
                extent: [-1, 10],
            }),
        ).toMatchObject({
            ok: false,
            error: {
                code: "refused",
                path: "/extent",
                message: "/axes/3/extent must not reach zero on a log axis",
            },
        });
        expect(
            model.check("axis.add", {
                id: "t",
                dimension: "x",
                scale: "time",
                timeZone: "Mars/Olympus",
            }),
        ).toMatchObject({ ok: false, error: { path: "/timeZone" } });
    });

    it("an axis id cannot be a name every object has: the viewport is keyed by axis id", () => {
        // `viewport["constructor"]` is a function on any plain object: such an axis would read as
        // zoomed to no domain, in the commands and in the view
        for (const id of ["constructor", "toString", "__proto__"]) {
            const model = createChartModel({
                version: 1,
                axes: [],
                series: [],
            });
            const added = model.dispatch({
                command: "axis.add",
                payload: { id, dimension: "x", scale: "linear" },
            });
            expect(!added.ok && added.error).toMatchObject({
                code: "refused",
                path: "/payload/id",
            });
            expect(model.get("chart-state").axes).toEqual([]);
            expect(
                validateChart({
                    version: 1,
                    axes: [{ id, dimension: "x", scale: "linear" }],
                    series: [],
                }),
            ).toEqual([
                { path: "/axes/0/id", message: "cannot be an axis id" },
            ]);
        }
    });

    it("axis.set patches, removes with null, and leaves the rest", () => {
        const model = createChartModel({
            ...DOCUMENT,
            axes: [
                {
                    id: "x",
                    dimension: "x",
                    scale: "time",
                    extent: [0, 1000],
                    tickCount: 4,
                },
                ...DOCUMENT.axes.slice(1),
            ],
        });
        const before = model.get("chart-state");
        const result = model.run("axis.set", {
            axisId: "x",
            extent: null,
            nice: true,
        });
        expect(result).toEqual({
            ok: true,
            value: {
                id: "x",
                dimension: "x",
                scale: "time",
                tickCount: 4,
                nice: true,
            },
        });
        const after = model.get("chart-state");
        expect(Object.isFrozen(after.axes[0])).toBe(true);
        // untouched nodes are shared
        expect(after.axes[1]).toBe(before.axes[1]);
        expect(after.series).toBe(before.series);
        // a patch that changes nothing changes no state
        model.run("axis.set", { axisId: "x", nice: true, extent: null });
        expect(model.get("chart-state")).toBe(after);
        expect(
            model.check("axis.set", { axisId: "q", nice: true }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/axisId" },
        });
    });

    it("axis.set copies what it is given: a later change to the payload changes no state", () => {
        const model = createChartModel(DOCUMENT);
        const categories = ["a", "b"];
        model.run("axis.set", { axisId: "x", categories });
        categories.push("c");
        expect(model.get("axis-by", { id: "x" })?.categories).toEqual([
            "a",
            "b",
        ]);
    });

    it("a new scale resets the axis' zoom, follow flag and brush range; another field keeps them", () => {
        const { model } = createFixture();
        model.run("viewport.zoom", { axisId: "x", domain: [500_000, 999_000] });
        model.run("brush.set", {
            ranges: [
                { axisId: "x", range: [1000, 2000] },
                { axisId: "y", range: [0, 1] },
            ],
        });
        expect(model.is("axis-following", { axisId: "x" })).toBe(true);
        model.run("axis.set", { axisId: "x", tickCount: 3 });
        expect(model.is("axis-zoomed", { axisId: "x" })).toBe(true);
        expect(model.get("brush")?.ranges).toHaveLength(2);
        model.run("axis.set", { axisId: "x", scale: "linear" });
        expect(model.is("axis-zoomed", { axisId: "x" })).toBe(false);
        expect(model.get("follow")).toEqual([]);
        expect(model.get("brush")).toEqual({
            ranges: [{ axisId: "y", range: [0, 1] }],
        });
    });

    it("axis.set is refused, with the document's issue, when the chart would not be valid", () => {
        const model = createChartModel({
            ...DOCUMENT,
            series: [
                {
                    id: "a",
                    kind: "area",
                    xAxisId: "x",
                    yAxisId: "y",
                    stack: "s",
                },
            ],
        });
        const refused = model.check("axis.set", { axisId: "y", scale: "log" });
        expect(refused).toMatchObject({
            ok: false,
            error: {
                code: "refused",
                message: "/series/0/stack must not pile on a log axis",
                issues: [{ path: "/series/0/stack" }],
            },
        });
        expect(
            model.check("axis.set", { axisId: "y", extent: [5, 1] }),
        ).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/extent" },
        });
        // nothing changed
        expect(model.get("axis-by", { id: "y" })?.scale).toBe("linear");
    });

    it("axis.remove is refused while a series is drawn on the axis, then takes its view state along", () => {
        const { model } = createFixture();
        expect(model.check("axis.remove", { axisId: "y2" })).toMatchObject({
            ok: false,
            error: {
                code: "refused",
                path: "/axisId",
                message: 'Series "b" is drawn on axis "y2"',
            },
        });
        model.run("viewport.zoom", { axisId: "y2", domain: [10, 20] });
        model.run("brush.set", { ranges: [{ axisId: "y2", range: [1, 2] }] });
        model.run("series.set", { seriesId: "b", yAxisId: "y" });
        expect(model.run("axis.remove", { axisId: "y2" })).toEqual({
            ok: true,
            value: { axisId: "y2" },
        });
        expect(model.get("axis-by", { id: "y2" })).toBeUndefined();
        expect(model.get("viewport")).toEqual({});
        expect(model.get("brush")).toBeNull();
        expect(model.check("axis.remove", { axisId: "y2" })).toMatchObject({
            ok: false,
            error: { code: "not_found" },
        });
    });
});

describe("series descriptor commands", () => {
    it("series.add places the series, and refuses a taken id, a missing axis, a wrong dimension", () => {
        const model = createChartModel(DOCUMENT);
        const added = model.run("series.add", {
            id: "d",
            kind: "scatter",
            xAxisId: "x",
            yAxisId: "y2",
            index: 1,
            hidden: true,
        });
        expect(added.ok && added.value).toEqual({
            id: "d",
            kind: "scatter",
            xAxisId: "x",
            yAxisId: "y2",
            hidden: true,
        });
        expect(
            model.get("chart-state").series.map((entry) => entry.id),
        ).toEqual(["a", "d", "b", "c"]);
        const line = { kind: "line", xAxisId: "x", yAxisId: "y" } as const;
        expect(model.check("series.add", { ...line, id: "a" })).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/id" },
        });
        expect(
            model.check("series.add", { ...line, yAxisId: "nope" }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/yAxisId" },
        });
        expect(
            model.check("series.add", { ...line, yAxisId: "x" }),
        ).toMatchObject({
            ok: false,
            error: {
                code: "refused",
                path: "/yAxisId",
                message: "/series/4/yAxisId names a x axis",
            },
        });
        expect(model.check("series.add", { kind: "line" })).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/xAxisId" },
        });
        // an index past the end is the end
        const last = model.run("series.add", { ...line, id: "e", index: 99 });
        expect(last.ok).toBe(true);
        expect(model.get("chart-state").series.at(-1)?.id).toBe("e");
    });

    it("series.set changes the kind, the axes and the options, and removes an option with null", () => {
        const model = createChartModel(DOCUMENT);
        expect(
            model.run("series.set", {
                seriesId: "a",
                kind: "area",
                curve: "monotone",
                stack: "s",
            }),
        ).toEqual({
            ok: true,
            value: {
                id: "a",
                kind: "area",
                xAxisId: "x",
                yAxisId: "y",
                hidden: false,
                curve: "monotone",
                stack: "s",
            },
        });
        const state = model.get("chart-state");
        model.run("series.set", { seriesId: "a", curve: "monotone" });
        expect(model.get("chart-state")).toBe(state);
        const cleared = model.run("series.set", {
            seriesId: "a",
            curve: null,
            stack: null,
            yAxisId: "y2",
        });
        expect(cleared.ok && cleared.value).toEqual({
            id: "a",
            kind: "area",
            xAxisId: "x",
            yAxisId: "y2",
            hidden: false,
        });
        expect(
            model.check("series.set", { seriesId: "a", xAxisId: "y" }),
        ).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/xAxisId" },
        });
        expect(
            model.check("series.set", { seriesId: "a", xAxisId: "gone" }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/xAxisId" },
        });
        expect(
            model.check("series.set", { seriesId: "z", kind: "bar" }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/seriesId" },
        });
    });

    it("series.move changes the order: an index past the end is last, the same place changes nothing", () => {
        const model = createChartModel(DOCUMENT);
        const order = () =>
            model.get("chart-state").series.map((entry) => entry.id);
        expect(model.run("series.move", { seriesId: "c", index: 0 })).toEqual({
            ok: true,
            value: { seriesId: "c", index: 0 },
        });
        expect(order()).toEqual(["c", "a", "b"]);
        expect(model.run("series.move", { seriesId: "c", index: 9 })).toEqual({
            ok: true,
            value: { seriesId: "c", index: 2 },
        });
        expect(order()).toEqual(["a", "b", "c"]);
        const state = model.get("chart-state");
        model.run("series.move", { seriesId: "b", index: 1 });
        expect(model.get("chart-state")).toBe(state);
        expect(model.can("series.move", { seriesId: "z", index: 0 })).toBe(
            false,
        );
    });

    it("series.remove takes the series' selection and focus with it", () => {
        const model = createChartModel(DOCUMENT);
        model.run("selection.set", {
            points: [
                { seriesId: "a", index: 1 },
                { seriesId: "b", index: 2 },
            ],
        });
        model.run("point.focus", { seriesId: "a", index: 1 });
        expect(model.run("series.remove", { seriesId: "a" })).toEqual({
            ok: true,
            value: { seriesId: "a" },
        });
        expect(model.get("selection")).toEqual([{ seriesId: "b", index: 2 }]);
        expect(model.get("focused-point")).toBeNull();
        expect(model.get("series-by", { id: "a" })).toBeUndefined();
        expect(validateChart(model.get("chart-json"))).toEqual([]);
        expect(model.check("series.remove", { seriesId: "a" })).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/seriesId" },
        });
    });
});

describe("chart.set", () => {
    it("sets and removes the time zone, and refuses a name the runtime does not know", () => {
        const model = createChartModel(DOCUMENT);
        expect(model.run("chart.set", { timeZone: "Asia/Tokyo" })).toEqual({
            ok: true,
            value: { timeZone: "Asia/Tokyo", weekStart: null },
        });
        expect(model.get("time-zone")).toBe("Asia/Tokyo");
        expect(model.check("chart.set", { timeZone: "Nowhere/Land" })).toEqual({
            ok: false,
            error: {
                code: "refused",
                message: '"Nowhere/Land" names no time zone',
                path: "/timeZone",
            },
        });
        // a field left out stays
        expect(model.run("chart.set", {})).toEqual({
            ok: true,
            value: { timeZone: "Asia/Tokyo", weekStart: null },
        });
        model.run("chart.set", { timeZone: null });
        expect("timeZone" in model.get("chart-state")).toBe(false);
        expect("timeZone" in model.get("chart-json")).toBe(false);
    });

    it("sets and removes the first day of the week, beside the zone (Issue #66)", () => {
        const model = createChartModel(DOCUMENT);
        expect(
            model.run("chart.set", { timeZone: "UTC", weekStart: 7 }),
        ).toEqual({ ok: true, value: { timeZone: "UTC", weekStart: 7 } });
        expect(model.get("chart-state").weekStart).toBe(7);
        expect(model.get("chart-json").weekStart).toBe(7);
        // one field changed, the other kept
        expect(model.run("chart.set", { timeZone: null })).toEqual({
            ok: true,
            value: { timeZone: null, weekStart: 7 },
        });
        expect(
            model.check("chart.set", { weekStart: 8 as unknown as 7 }),
        ).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/weekStart" },
        });
        model.run("chart.set", { weekStart: null });
        expect("weekStart" in model.get("chart-state")).toBe(false);
        // a document's own, loaded and refused like the schema says
        expect(
            createChartModel({ ...DOCUMENT, weekStart: 3 }).get("chart-state")
                .weekStart,
        ).toBe(3);
        expect(
            validateChart({ ...DOCUMENT, weekStart: 0 }).map(
                (issue) => issue.path,
            ),
        ).toContain("/weekStart");
    });
});

describe("the brush on two axes and viewport.fit", () => {
    it("brushes a rectangle: one range per axis, each ascending", () => {
        const model = createChartModel(DOCUMENT);
        const set = model.run("brush.set", {
            ranges: [
                { axisId: "x", range: [50, 10] },
                { axisId: "y", range: [1, 3] },
                { axisId: "y2", range: [300, 100] },
            ],
        });
        expect(set).toEqual({
            ok: true,
            value: {
                ranges: [
                    { axisId: "x", range: [10, 50] },
                    { axisId: "y", range: [1, 3] },
                    { axisId: "y2", range: [100, 300] },
                ],
            },
        });
        expect(Object.isFrozen(model.get("brush")?.ranges[0]?.range)).toBe(
            true,
        );
        expect(
            model.check("brush.set", {
                ranges: [
                    { axisId: "x", range: [0, 1] },
                    { axisId: "x", range: [2, 3] },
                ],
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/ranges/1/axisId" },
        });
        expect(model.check("brush.set", { ranges: [] })).toMatchObject({
            ok: false,
            error: { code: "invalid_payload", path: "/ranges" },
        });
        // a document's brush is checked the same way
        expect(
            validateChart({
                ...DOCUMENT,
                brush: {
                    ranges: [
                        { axisId: "x", range: [0, 1] },
                        { axisId: "nope", range: [0, 1] },
                        { axisId: "x", range: [0, 1] },
                    ],
                },
            }).map((issue) => issue.path),
        ).toEqual(["/brush/ranges/1/axisId", "/brush/ranges/2/axisId"]);
    });

    it("fits several axes in one step, under each axis' rules", () => {
        const { model } = createFixture();
        const events: string[] = [];
        model.subscribe((event) => events.push(event.command));
        const fit = model.run("viewport.fit", {
            ranges: [
                { axisId: "x", range: [300_000, 100_000] },
                { axisId: "y", range: [-5, 5] },
            ],
        });
        expect(fit).toEqual({
            ok: true,
            value: {
                axes: [
                    { axisId: "x", domain: [100_000, 300_000] },
                    { axisId: "y", domain: [-5, 5] },
                ],
            },
        });
        expect(model.get("viewport")).toEqual({
            x: [100_000, 300_000],
            y: [-5, 5],
        });
        expect(events).toEqual(["viewport.fit"]);
    });

    it("all ranges apply or none does, and the refusal names the range", () => {
        const { model } = createFixture();
        const refused = model.run("viewport.fit", {
            ranges: [
                { axisId: "x", range: [100_000, 300_000] },
                { axisId: "y", range: [1, 1] },
            ],
        });
        expect(refused).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/ranges/1/range" },
        });
        expect(model.get("viewport")).toEqual({});
        expect(
            model.check("viewport.fit", {
                ranges: [{ axisId: "nope", range: [0, 1] }],
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "not_found", path: "/ranges/0/axisId" },
        });
        expect(
            model.check("viewport.fit", {
                ranges: [
                    { axisId: "x", range: [0, 1000] },
                    { axisId: "x", range: [0, 2000] },
                ],
            }),
        ).toMatchObject({
            ok: false,
            error: { code: "refused", path: "/ranges/1/axisId" },
        });
    });

    it("fits to the brush, which stays; refused when nothing is brushed", () => {
        const { model } = createFixture();
        expect(model.check("viewport.fit", { to: "brush" })).toEqual({
            ok: false,
            error: {
                code: "refused",
                message: "There is no brush to fit",
                path: "/to",
            },
        });
        model.run("brush.set", {
            ranges: [
                { axisId: "x", range: [200_000, 400_000] },
                { axisId: "y", range: [0, 5] },
            ],
        });
        const fit = model.run("viewport.fit", { to: "brush" });
        expect(fit.ok && fit.value.axes).toEqual([
            { axisId: "x", domain: [200_000, 400_000] },
            { axisId: "y", domain: [0, 5] },
        ]);
        expect(model.get("brush")?.ranges).toHaveLength(2);
    });
});

describe("check says why", () => {
    it("returns what run would, changes nothing, and tells middleware it is a dry run", () => {
        const { model } = createFixture();
        const dry: boolean[] = [];
        model.use((context, next) => {
            dry.push(context.dryRun);
            return next();
        });
        const state = model.get("chart-state");
        const payload = { axisId: "x", domain: [100_000, 200_000] } as const;
        expect(model.check("viewport.zoom", payload)).toEqual({
            ok: true,
            value: { axisId: "x", domain: [100_000, 200_000] },
        });
        expect(model.get("chart-state")).toBe(state);
        expect(model.run("viewport.zoom", payload)).toEqual(
            model.check("viewport.zoom", payload),
        );
        expect(dry).toEqual([true, false, true]);
    });

    it("every refusal carries a code, a message and, when a field is at fault, its path", () => {
        const { model } = createFixture();
        model.run("series.hide", { seriesId: "b" });
        const refusals = [
            model.check("point.focus", { seriesId: "b", index: 0 }),
            model.check("selection.set", {
                points: [
                    { seriesId: "a", index: 0 },
                    { seriesId: "b", index: 0 },
                ],
            }),
            model.check("viewport.zoom", { axisId: "x", domain: [5, 5] }),
            model.check("viewport.zoom", { axisId: "q", domain: [0, 5] }),
            model.check("points.shift", { seriesId: "q", by: 1 }),
        ];
        expect(
            refusals.map((result) =>
                result.ok ? "ok" : [result.error.code, result.error.path],
            ),
        ).toEqual([
            ["refused", "/seriesId"],
            ["refused", "/points/1/seriesId"],
            ["refused", "/domain"],
            ["not_found", "/axisId"],
            ["not_found", "/seriesId"],
        ]);
        for (const result of refusals) {
            expect(!result.ok && result.error.message.length).toBeGreaterThan(
                5,
            );
        }
    });
});

describe("axis.set holds the zoom to the axis' new rules at once", () => {
    const model = () =>
        createChartModel({
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "linear", extent: [0, 100] },
                {
                    id: "c",
                    dimension: "y",
                    scale: "band",
                    categories: ["a", "b", "c", "d", "e", "f"],
                },
            ],
            series: [],
        });

    it("a smaller extent moves the zoom inside it, or resets it when it covers it all", () => {
        const chart = model();
        chart.run("viewport.zoom", { axisId: "x", domain: [70, 90] });
        chart.run("axis.set", { axisId: "x", extent: [0, 80] });
        expect(chart.get("viewport").x).toEqual([60, 80]);
        // at the end of the extent now: it follows it
        expect(chart.is("axis-following", { axisId: "x" })).toBe(true);
        chart.run("axis.set", { axisId: "x", extent: [60, 75] });
        expect(chart.get("viewport").x).toBeUndefined();
        expect(chart.is("axis-zoomed", { axisId: "x" })).toBe(false);
    });

    it("fewer categories move a band zoom inside the bands left", () => {
        const chart = model();
        chart.run("viewport.zoom", { axisId: "c", domain: [3, 5] });
        chart.run("axis.set", {
            axisId: "c",
            categories: ["a", "b", "c", "d"],
        });
        expect(chart.get("viewport").c).toEqual([2, 4]);
        chart.run("axis.set", { axisId: "c", categories: ["a", "b"] });
        expect(chart.get("viewport").c).toBeUndefined();
    });

    it("a wider minimum span widens the zoom around its middle", () => {
        const chart = model();
        chart.run("viewport.zoom", { axisId: "x", domain: [40, 50] });
        chart.run("axis.set", { axisId: "x", minSpan: 20 });
        expect(chart.get("viewport").x).toEqual([35, 55]);
        // and the same rule for the next zoom
        expect(
            chart.check("viewport.zoom", { axisId: "x", domain: [40, 50] }).ok,
        ).toBe(false);
    });

    it("a following axis stays at its extent's end", () => {
        const chart = model();
        chart.run("viewport.zoom", { axisId: "x", domain: [80, 100] });
        expect(chart.is("axis-following", { axisId: "x" })).toBe(true);
        chart.run("axis.set", { axisId: "x", extent: [0, 200] });
        expect(chart.get("viewport").x).toEqual([180, 200]);
        expect(chart.get("follow")).toEqual(["x"]);
    });

    it("an edit that leaves the rules held changes no zoom", () => {
        const chart = model();
        chart.run("viewport.zoom", { axisId: "x", domain: [20, 40] });
        const zoom = chart.get("viewport").x;
        chart.run("axis.set", { axisId: "x", nice: true, extent: [0, 120] });
        expect(chart.get("viewport").x).toBe(zoom);
        // a domain whose middle floating point cannot hold stays as it is
        chart.run("viewport.zoom", { axisId: "x", domain: [0.1, 0.3] });
        const fraction = chart.get("viewport").x;
        chart.run("axis.set", { axisId: "x", extent: [0, 110] });
        expect(chart.get("viewport").x).toBe(fraction);
    });
});
