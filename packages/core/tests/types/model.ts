// Type fixtures (compiled by `pnpm typecheck`, never run): with a `ChartTypes` registry a wrong
// series or axis id, a wrong payload, a wrong key or an unknown command is a compile error, in
// the model, the data store, the engine, the middleware and the events.
import type { BatchEntry } from "../../src/commands/command-types.ts";
import { restoreCommands } from "../../src/commands/restore-commands.ts";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { KeymapEntry } from "../../src/keyboard/keymap.ts";
import type { ChartDocument, PointRef } from "../../src/model/chart-types.ts";
import {
    type ChartModel,
    createChartModel,
    type Middleware,
} from "../../src/model/create-chart-model.ts";

type Types = { seriesId: "revenue" | "cost"; axisId: "time" | "amount" };

/** Uses values, so fixtures do not trip noUnusedLocals. */
function use(..._values: unknown[]): void {}

export const DOCUMENT: ChartDocument<Types> = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time" },
        { id: "amount", dimension: "y", scale: "linear" },
    ],
    series: [
        { id: "revenue", kind: "line", xAxisId: "time", yAxisId: "amount" },
        // @ts-expect-error: "price" is not an axis of the registry
        { id: "cost", kind: "line", xAxisId: "time", yAxisId: "price" },
    ],
    selection: [
        { seriesId: "cost", index: 0 },
        // @ts-expect-error: "profit" is not a series of the registry
        { seriesId: "profit", index: 0 },
    ],
};

export function commands(model: ChartModel<Types>): void {
    model.run("series.hide", { seriesId: "revenue" });
    // @ts-expect-error: a typo in a series id
    model.run("series.hide", { seriesId: "revenu" });
    // @ts-expect-error: a typo in an axis id
    model.run("viewport.zoom", { axisId: "tmie", domain: [0, 1] });
    // @ts-expect-error: a domain is two numbers
    model.run("viewport.zoom", { axisId: "time", domain: [0] });
    // @ts-expect-error: a payload field of another command
    model.run("viewport.pan", { axisId: "time", factor: 2 });
    // @ts-expect-error: no such command
    model.run("series.explode", { seriesId: "revenue" });
    // @ts-expect-error: a payload is required
    model.run("series.hide");
    // `can` and `check` take what `run` takes
    model.can("point.focus", { seriesId: "cost", index: 3 });
    // @ts-expect-error: a typo in a series id
    model.can("point.focus", { seriesId: "costs", index: 3 });
    // @ts-expect-error: an index is a number
    model.check("point.focus", { seriesId: "cost", index: "3" });

    // the focus: its commands, its key, and the ids in what they return
    model.run("series.focus", { seriesId: "cost" });
    // @ts-expect-error: a typo in a series id
    model.run("series.focus", { seriesId: "costs" });
    model.run("focus.next", {});
    model.run("focus.first", { scope: "all" });
    // @ts-expect-error: a scope is "view" or "all"
    model.run("focus.first", { scope: "page" });
    model.run("focus.across", { to: "previous" });
    // @ts-expect-error: `to` is required
    model.run("focus.across", {});
    // @ts-expect-error: `to` is "next" or "previous"
    model.run("focus.page", { to: "forward" });
    const moved = model.run("focus.in", {});
    if (moved.ok && moved.value.level !== "chart") {
        const id: "revenue" | "cost" = moved.value.seriesId;
        use(id);
        // @ts-expect-error: a series has no index
        use(moved.value.level === "series" && moved.value.index);
    }
    const focus = model.get("focus");
    if (focus.level === "point") {
        const index: number = focus.index;
        // @ts-expect-error: the focus' series is one of the registry's
        const other: "profit" = focus.seriesId;
        use(index, other);
    }
    model.is("series-focused", { seriesId: "revenue" });
    // @ts-expect-error: a typo in a series id
    model.is("series-focused", { seriesId: "revenu" });

    model.run("brush.set", {
        ranges: [
            { axisId: "time", range: [0, 10] },
            { axisId: "amount", range: [1, 2] },
        ],
    });
    // @ts-expect-error: a typo in an axis id of a brush range
    model.run("brush.set", { ranges: [{ axisId: "x", range: [0, 10] }] });
    model.run("viewport.fit", { to: "brush" });
    // @ts-expect-error: the brush is the only thing to fit to
    model.run("viewport.fit", { to: "selection" });

    model.run("series.add", {
        id: "cost",
        kind: "bar",
        xAxisId: "time",
        yAxisId: "amount",
    });
    model.run("series.add", {
        // @ts-expect-error: a kind the chart does not draw
        kind: "pie",
        xAxisId: "time",
        yAxisId: "amount",
    });
    model.run("series.set", { seriesId: "cost", curve: null, stack: "all" });
    // @ts-expect-error: a series' id does not change
    model.run("series.set", { seriesId: "cost", id: "revenue" });
    model.run("axis.set", { axisId: "amount", scale: "log", extent: null });
    // @ts-expect-error: an axis' dimension does not change
    model.run("axis.set", { axisId: "amount", dimension: "x" });
    // @ts-expect-error: a scale cannot be removed
    model.run("axis.set", { axisId: "amount", scale: null });

    // a result is typed by its command, ids included
    const hidden = model.run("series.toggle", { seriesId: "cost" });
    if (hidden.ok) {
        const id: "revenue" | "cost" = hidden.value.seriesId;
        const flag: boolean = hidden.value.hidden;
        // @ts-expect-error: a toggle's result has no domain
        use(id, flag, hidden.value.domain);
    } else {
        const code: string = hidden.error.code;
        use(code, hidden.error.path);
    }

    // a batch's entries are typed like `run`
    model.run("batch", {
        commands: [
            { command: "series.show", payload: { seriesId: "revenue" } },
            { command: "viewport.reset" },
            { command: "brush.clear", payload: {} },
        ],
    });
    model.run("batch", {
        commands: [
            // @ts-expect-error: a typo in a series id inside a batch
            { command: "series.show", payload: { seriesId: "revenues" } },
        ],
    });
    model.run("batch", {
        // @ts-expect-error: a batch cannot hold a batch
        commands: [{ command: "batch", payload: { commands: [] } }],
    });
    // @ts-expect-error: `series.hide` needs its payload
    const entry: BatchEntry<Types> = { command: "series.hide" };
    use(entry);
}

export function keys(model: ChartModel<Types>): void {
    const series = model.get("series-by", { id: "revenue" });
    const axisId: "time" | "amount" | undefined = series?.xAxisId;
    // @ts-expect-error: a typo in a series id
    model.get("series-by", { id: "revenues" });
    // @ts-expect-error: a typo in an axis id
    model.get("axis-by", { id: "tmie" });
    // @ts-expect-error: no such key
    model.get("camera");
    // @ts-expect-error: `series-by` needs its payload
    model.get("series-by");
    const focused: PointRef<Types> | null = model.get("focused-point");
    const following: readonly ("time" | "amount")[] = model.get("follow");
    const zoom = model.get("viewport").time;
    use(axisId, focused, following, zoom);

    model.is("series-hidden", { seriesId: "cost" });
    // @ts-expect-error: a typo in a series id
    model.is("series-hidden", { seriesId: "costs" });
    model.is("axis-zoomed", { axisId: "time" });
    // @ts-expect-error: a typo in an axis id
    model.is("axis-following", { axisId: "tiem" });
    model.is("viewport-zoomed");
    // @ts-expect-error: no such question
    model.is("series-visible", { seriesId: "cost" });

    // the state and the document carry the registry's ids
    const state = model.get("chart-state");
    const first: "revenue" | "cost" | undefined = state.series[0]?.id;
    const saved: ChartDocument<Types> = model.get("chart-json");
    use(first, saved);
}

export const middleware: Middleware<Types> = (context, next) => {
    // checking the command narrows the payload
    if (context.command === "series.hide") {
        const id: "revenue" | "cost" = context.payload.seriesId;
        // @ts-expect-error: `series.hide` has no axis
        use(id, context.payload.axisId);
        context.payload = { seriesId: "cost" };
        // @ts-expect-error: a rewritten payload is still this command's
        context.payload = { seriesId: "profit" };
    }
    if (context.command === "viewport.pan") {
        const by: number = context.payload.by;
        use(by, context.get("axis-by", { id: context.payload.axisId }));
    }
    return next();
};

export function events(model: ChartModel<Types>): void {
    model.use(middleware);
    model.subscribe((event) => {
        const before: readonly PointRef<Types>[] = event.before.selection;
        use(before, event.transient, event.meta);
        if (event.command === "viewport.zoom" && event.result.ok) {
            const axisId: "time" | "amount" = event.result.value.axisId;
            // @ts-expect-error: a zoom's result has no series
            use(axisId, event.result.value.seriesId);
        }
        // @ts-expect-error: no such command to compare with
        if (event.command === "camera.set") use(event);
    });
}

export function storeAndEngine(model: ChartModel<Types>): void {
    const data = createChartData<Types>();
    data.set("revenue", { x: [0, 1], y: [1, 2] });
    // @ts-expect-error: a typo in a series id
    data.set("revenu", { x: [0, 1], y: [1, 2] });
    // @ts-expect-error: a typo in a series id
    data.get("costs");
    data.subscribe((seriesId) => {
        const id: "revenue" | "cost" = seriesId;
        use(id);
    });

    // the engine takes the model's registry: what it returns carries the same ids
    const engine = createChartEngine({ model, data, zoomAxisId: "time" });
    const target = engine.get("hover")?.target;
    if (target) model.run("point.focus", target);
    for (const series of engine.get("view").series) {
        model.run("series.toggle", { seriesId: series.seriesId });
        model.is("axis-zoomed", { axisId: series.xAxisId });
    }
    const focused = engine.get("focused-point");
    if (focused) {
        const id: "revenue" | "cost" = focused.seriesId;
        use(id);
    }
    const box = engine.get("focused-series");
    if (box) {
        const id: "revenue" | "cost" = box.seriesId;
        use(id);
    }
    // a remapped keymap binds keys to the chart's own commands and ids
    createChartEngine({
        model,
        data,
        keymap: (defaults) => [
            ...defaults,
            {
                key: "h",
                action: "command",
                command: {
                    command: "series.hide",
                    payload: { seriesId: "cost" },
                },
            },
        ],
    });
    const wrongId: KeymapEntry<Types> = {
        key: "h",
        action: "command",
        // @ts-expect-error: a typo in a series id
        command: { command: "series.hide", payload: { seriesId: "x" } },
    };
    // @ts-expect-error: no such action
    const wrongAction: KeymapEntry<Types> = { key: "j", action: "jump" };
    use(wrongId, wrongAction);
    engine.run("key", { key: "Home", ctrl: true });
    // @ts-expect-error: a typo in the zoom axis
    createChartEngine({ model, data, zoomAxisId: "tmie" });
    engine.run("hover-at", { x: 1, y: 2 });
    engine.can("key", { key: "ArrowRight" });
    // @ts-expect-error: `hover-at` takes a point
    engine.check("hover-at", { x: 1 });
    // @ts-expect-error: no such action
    engine.run("popout");

    // a typed model and store are still a model and a store for code without the registry
    const untyped: ChartModel = model;
    createChartEngine({ model: untyped, data: createChartData() });

    // the commands that restore a state are typed, and run as one batch
    const commands = restoreCommands(model.get("chart-state"), {
        hidden: ["cost"],
        viewport: { time: [0, 1] },
    });
    model.run("batch", { commands });
    // @ts-expect-error: a typo in a hidden series' id
    restoreCommands(model.get("chart-state"), { hidden: ["costs"] });
}

export function untypedStillWorks(): void {
    // without a registry every id is a string
    const model = createChartModel({ version: 1, axes: [], series: [] });
    model.run("series.hide", { seriesId: "anything" });
    // @ts-expect-error: but payloads are still checked
    model.run("series.hide", { series: "anything" });
    const typed = createChartModel<Types>({ version: 1, axes: [], series: [] });
    // @ts-expect-error: the registry is the model's from its creation
    typed.run("series.hide", { seriesId: "anything" });
}

type Annotated = Types & { annotationId: "goal" | "launch" };

/** Annotation ids are typed by a registry that names them, and stay strings without one. */
export function annotations(
    model: ChartModel<Annotated>,
    loose: ChartModel<Types>,
): void {
    model.run("annotation.add", {
        annotation: { id: "goal", kind: "line", axisId: "amount", value: 9 },
    });
    model.run("annotation.add", {
        // @ts-expect-error: "target" is not an annotation of the registry
        annotation: { id: "target", kind: "line", axisId: "amount", value: 9 },
    });
    model.run("annotation.add", {
        annotation: {
            id: "launch",
            kind: "band",
            // @ts-expect-error: "price" is not an axis of the registry
            ranges: [{ axisId: "price", range: [0, 1] }],
        },
    });
    model.run("annotation.set", {
        annotation: {
            id: "launch",
            kind: "point",
            at: { seriesId: "revenue", index: 2 },
        },
    });
    model.run("annotation.remove", { annotationId: "goal" });
    // @ts-expect-error: a typo in an annotation id
    model.run("annotation.remove", { annotationId: "gaol" });
    const ids: readonly ("goal" | "launch")[] = model
        .get("annotations")
        .map((entry) => entry.id);
    // a registry without `annotationId`: any string
    loose.run("annotation.remove", { annotationId: "anything" });
    use(ids);
}
