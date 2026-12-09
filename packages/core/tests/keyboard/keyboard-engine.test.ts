// The keyboard on the engine: keys on the attached plot run commands (with the keyboard's meta),
// and every focus, selection and keyboard viewport change leaves an announcement record.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import {
    type ChartEngineOptions,
    createChartEngine,
} from "../../src/engine/chart-engine.ts";
import type { ChartAnnouncement } from "../../src/keyboard/announcement.ts";
import type { ChartDocument } from "../../src/model/chart-types.ts";
import {
    type ChartModelOptions,
    createChartModel,
} from "../../src/model/create-chart-model.ts";
import { createFixture, DOCUMENT } from "../fixtures/chart.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

function setup(
    options: {
        keymap?: ChartEngineOptions["keymap"];
        navigation?: ChartModelOptions["navigation"];
    } = {},
) {
    const { data } = createFixture();
    const model = createChartModel(DOCUMENT, {
        data,
        ...(options.navigation ? { navigation: options.navigation } : {}),
    });
    const fake = createFakeHost();
    const engine = createChartEngine({
        model,
        data,
        host: fake.host,
        ...(options.keymap ? { keymap: options.keymap } : {}),
    });
    engine.adapter.setLayout({
        insets: { top: 10, bottom: 30, start: 50, end: 10 },
    });
    const element = fakeElement();
    engine.adapter.attach(element);
    fake.resize({ width: 860, height: 440 });
    const announcements: ChartAnnouncement[] = [];
    engine.subscribe((change) => {
        if (change === "announcement") {
            const value = engine.get("announcement");
            if (value) announcements.push(value);
        }
    });
    const press = (
        key: string,
        modifiers: { shift?: boolean; ctrl?: boolean; alt?: boolean } = {},
    ) => {
        const event = Object.assign(
            new Event("keydown", { cancelable: true }),
            {
                key,
                shiftKey: modifiers.shift ?? false,
                ctrlKey: modifiers.ctrl ?? false,
                metaKey: false,
                altKey: modifiers.alt ?? false,
            },
        );
        element.dispatchEvent(event);
        return event;
    };
    return { model, data, engine, element, announcements, press };
}

describe("the engine's keyboard", () => {
    it("walks chart, series and points from the keys on the plot, each step a command", () => {
        const { model, engine, press } = setup();
        const commands: string[] = [];
        model.subscribe((event) => {
            expect(event.meta).toEqual({ source: "keyboard" });
            commands.push(event.command);
        });
        // from the chart, an arrow enters the series
        const event = press("ArrowRight");
        expect(event.defaultPrevented).toBe(true);
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "a" });
        press("ArrowRight");
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "b" });
        press("ArrowUp");
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "a" });
        press("End");
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "c" });
        press("Home");
        // Enter drills in to the series' first point
        press("Enter");
        expect(model.get("focused-point")).toEqual({ seriesId: "a", index: 0 });
        press("ArrowRight");
        press("ArrowRight");
        expect(model.get("focused-point")?.index).toBe(2);
        press("ArrowDown");
        expect(model.get("focused-point")).toEqual({ seriesId: "b", index: 2 });
        press("ArrowLeft");
        expect(model.get("focused-point")).toEqual({ seriesId: "b", index: 1 });
        const target = engine.get("focused-point");
        expect(target?.seriesId).toBe("b");
        expect(target?.inPlot).toBe(true);
        expect(engine.get("focused-point")).toBe(target);
        // Escape drills out a level at a time, then has nothing left to leave
        press("Escape");
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "b" });
        press("Escape");
        expect(model.get("focus")).toEqual({ level: "chart" });
        const count = commands.length;
        expect(press("Escape").defaultPrevented).toBe(true);
        expect(commands).toHaveLength(count);
        expect(commands).toEqual([
            "focus.next",
            "focus.next",
            "focus.across",
            "focus.last",
            "focus.first",
            "focus.in",
            "focus.next",
            "focus.next",
            "focus.across",
            "focus.previous",
            "focus.out",
            "focus.out",
        ]);
        // a key that is not in the keymap does nothing and is not prevented
        expect(press("a").defaultPrevented).toBe(false);
        // nor is a key with Alt (the browser's and the screen reader's), or Tab
        expect(press("ArrowRight", { alt: true }).defaultPrevented).toBe(false);
        expect(press("Tab").defaultPrevented).toBe(false);
        expect(press("Enter", { shift: true }).defaultPrevented).toBe(false);
        expect(model.get("focus")).toEqual({ level: "chart" });
    });

    it("announces every level as a record: the series' summary, the point, the way back", () => {
        const { announcements, press } = setup();
        press("ArrowDown");
        expect(announcements.at(-1)).toEqual({
            kind: "series",
            seriesId: "a",
            position: 1,
            count: 3,
            points: 1000,
            x: [0, 999_000],
            y: [expect.any(Number), expect.any(Number)],
            from: "chart",
            meta: { source: "keyboard" },
        });
        press("ArrowDown");
        expect(announcements.at(-1)).toMatchObject({
            kind: "series",
            seriesId: "b",
            position: 2,
            count: 3,
            y: [0, 999],
            from: "series",
        });
        press(" ");
        expect(announcements.at(-1)).toEqual({
            kind: "focus",
            seriesId: "b",
            index: 0,
            x: 0,
            y: 0,
            position: 1,
            count: 1000,
            selected: false,
            from: "series",
            meta: { source: "keyboard" },
        });
        press("ArrowRight");
        press("ArrowRight");
        expect(announcements.at(-1)).toMatchObject({
            kind: "focus",
            index: 2,
            x: 2000,
            y: 2,
            position: 3,
            from: "point",
        });
        press("Escape");
        expect(announcements.at(-1)).toMatchObject({
            kind: "series",
            seriesId: "b",
            from: "point",
        });
        press("Escape");
        expect(announcements.at(-1)).toEqual({
            kind: "clear",
            what: "focus",
            meta: { source: "keyboard" },
        });
        // every record is JSON: no text, no function
        expect(JSON.parse(JSON.stringify(announcements))).toEqual(
            announcements,
        );
    });

    it("announces the moves of the focus whoever runs them, with the commit's meta", () => {
        const { model, announcements } = setup();
        model.dispatch({ command: "focus.in" }, { meta: { source: "agent" } });
        expect(announcements.at(-1)).toMatchObject({
            kind: "series",
            seriesId: "a",
            meta: { source: "agent" },
        });
        model.run("point.focus", { seriesId: "c", index: 4 });
        expect(announcements.at(-1)).toMatchObject({
            kind: "focus",
            seriesId: "c",
            from: "series",
            meta: {},
        });
        model.run("focus.out", {});
        model.run("focus.out", {});
        expect(announcements.at(-1)).toMatchObject({
            kind: "clear",
            what: "focus",
        });
        // a blur that is not a move of the navigation says nothing
        model.run("series.focus", { seriesId: "a" });
        const count = announcements.length;
        model.run("point.blur", {});
        expect(announcements).toHaveLength(count);
    });

    it("End and Home stay in view, PageDown jumps a tenth of it, Ctrl+Home and Ctrl+End leave it", () => {
        const { model, engine, press } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 299_000] });
        engine.run("key", { key: "ArrowRight" });
        engine.run("key", { key: "Enter" });
        expect(model.get("focused-point")?.index).toBe(100);
        engine.run("key", { key: "PageDown" });
        expect(model.get("focused-point")?.index).toBe(120);
        engine.run("key", { key: "End" });
        expect(model.get("focused-point")?.index).toBe(299);
        engine.run("key", { key: "Home" });
        expect(model.get("focused-point")?.index).toBe(100);
        // a page goes on past the view's edge, and the view follows
        engine.run("key", { key: "PageUp" });
        expect(model.get("focused-point")?.index).toBe(80);
        expect(model.get("viewport").x?.[0]).toBeLessThanOrEqual(80_000);
        press("End", { ctrl: true });
        expect(model.get("focused-point")?.index).toBe(999);
        expect(model.get("viewport").x?.[1]).toBe(999_000);
        engine.run("key", { key: "Home", ctrl: true });
        expect(model.get("focused-point")?.index).toBe(0);
        expect(model.get("viewport").x?.[0]).toBe(0);
    });

    it("pans a zoomed axis to bring a focused point into view, and announces the point", () => {
        const { model, engine, announcements } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 200_000] });
        model.run("point.focus", { seriesId: "a", index: 200 });
        engine.run("key", { key: "ArrowRight" });
        const domain = model.get("viewport").x;
        expect(domain?.[0]).toBeGreaterThan(100_000);
        expect(domain?.[1]).toBeGreaterThanOrEqual(201_000);
        // one commit: the point is what is said, not the pan
        expect(announcements.at(-1)).toMatchObject({
            kind: "focus",
            index: 201,
        });
        expect(engine.get("focused-point")?.inPlot).toBe(true);
    });

    it("never counts a focused point in a plot with no area", () => {
        const { model, engine } = setup();
        model.run("point.focus", { seriesId: "a", index: 0 });
        expect(engine.get("focused-point")?.inPlot).toBe(true);
        // the insets take the whole width: every value of x is the plot's one edge
        engine.adapter.setLayout({
            insets: { top: 10, bottom: 30, start: 430, end: 430 },
        });
        expect(engine.get("view").plot.width).toBe(0);
        expect(engine.get("focused-point")?.inPlot).toBe(false);
    });

    it("gives the focused series' box in the plot's pixels", () => {
        const { model, engine } = setup();
        expect(engine.get("focused-series")).toBeNull();
        model.run("series.focus", { seriesId: "b" });
        const { plot } = engine.get("view");
        const box = engine.get("focused-series");
        // b runs corner to corner of its axes: the whole plot
        expect(box).toEqual({
            seriesId: "b",
            x: plot.x,
            y: plot.y,
            width: plot.width,
            height: plot.height,
        });
        expect(engine.get("focused-series")).toBe(box);
        // zoomed to its first half, the box is still inside the plot
        model.run("viewport.zoom", { axisId: "x", domain: [0, 499_500] });
        const zoomed = engine.get("focused-series");
        expect(zoomed?.x).toBe(plot.x);
        expect(zoomed?.width).toBe(plot.width);
        model.run("focus.in", {});
        expect(engine.get("focused-series")).toBeNull();
        model.run("series.focus", { seriesId: "b" });
        model.run("series.hide", { seriesId: "b" });
        expect(engine.get("focused-series")).toBeNull();
    });

    it("zooms around the focused point with + and -, and pans with Shift and an arrow", () => {
        const { model, engine, announcements } = setup();
        model.run("point.focus", { seriesId: "a", index: 500 });
        engine.run("key", { key: "+" });
        const zoomed = model.get("viewport").x;
        expect(zoomed).toBeDefined();
        expect((zoomed?.[1] ?? 0) - (zoomed?.[0] ?? 0)).toBeCloseTo(
            999_000 * 0.8,
        );
        expect(announcements.at(-1)).toEqual({
            kind: "viewport",
            axisId: "x",
            domain: zoomed,
            meta: { source: "keyboard" },
        });
        engine.run("key", { key: "ArrowRight", shift: true });
        expect(model.get("viewport").x?.[0]).toBeGreaterThan(zoomed?.[0] ?? 0);
        engine.run("key", { key: "-" });
        engine.run("key", { key: "-" });
        expect(model.get("viewport").x).toBeUndefined();
    });

    it("on a point Enter selects it and Space adds it; Escape clears the brush, then goes out", () => {
        const { model, engine, announcements } = setup();
        model.run("point.focus", { seriesId: "a", index: 0 });
        engine.run("key", { key: "Enter" });
        expect(model.get("selection")).toEqual([{ seriesId: "a", index: 0 }]);
        expect(announcements.at(-1)).toMatchObject({
            kind: "selection",
            size: 1,
            added: { seriesId: "a", index: 0 },
        });
        engine.run("key", { key: "ArrowRight" });
        engine.run("key", { key: " " });
        expect(model.get("selection")).toHaveLength(2);
        // no modifier with Enter or Space is the chart's
        expect(engine.can("key", { key: "Enter", shift: true })).toBe(false);
        expect(engine.can("key", { key: " ", shift: true })).toBe(false);
        model.run("brush.set", {
            ranges: [{ axisId: "x", range: [0, 1000] }],
        });
        engine.run("key", { key: "Escape" });
        expect(model.get("brush")).toBeNull();
        expect(announcements.at(-1)).toEqual({
            kind: "clear",
            what: "brush",
            meta: { source: "keyboard" },
        });
        expect(model.get("focus").level).toBe("point");
        engine.run("key", { key: "Escape" });
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "a" });
    });

    it("never focuses a hidden series, and starts again when the focused one is hidden", () => {
        const { model, engine } = setup();
        model.run("series.hide", { seriesId: "b" });
        engine.run("key", { key: "ArrowRight" });
        engine.run("key", { key: "Enter" });
        engine.run("key", { key: "ArrowDown" });
        expect(model.get("focused-point")?.seriesId).toBe("c");
        model.run("series.hide", { seriesId: "c" });
        expect(engine.get("focused-point")).toBeNull();
        expect(model.get("focus")).toEqual({ level: "chart" });
        engine.run("key", { key: "ArrowRight" });
        engine.run("key", { key: "Enter" });
        expect(model.get("focused-point")).toEqual({ seriesId: "a", index: 0 });
    });

    it("mirrors the arrows in a right-to-left layout", () => {
        const { model, engine } = setup();
        engine.adapter.setLayout({ direction: "rtl" });
        expect(engine.get("keymap")[0]).toEqual({
            key: "ArrowLeft",
            shift: false,
            action: "next",
            command: { command: "focus.next" },
        });
        // among the series
        engine.run("key", { key: "ArrowLeft" });
        engine.run("key", { key: "ArrowLeft" });
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "b" });
        engine.run("key", { key: "ArrowRight" });
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "a" });
        // and among the points: left is towards larger x
        engine.run("key", { key: "Enter" });
        engine.run("key", { key: "ArrowLeft" });
        expect(model.get("focused-point")?.index).toBe(1);
        engine.run("key", { key: "ArrowRight" });
        expect(model.get("focused-point")?.index).toBe(0);
        // the point is drawn on the right of the mirrored plot
        const { plot } = engine.get("view");
        expect(engine.get("focused-point")?.px).toBe(plot.x + plot.width);
        // up and down, Home and End do not mirror
        engine.run("key", { key: "ArrowDown" });
        expect(model.get("focused-point")?.seriesId).toBe("b");
        engine.run("key", { key: "End" });
        expect(model.get("focused-point")?.index).toBe(999);
    });

    it("the help key announces the keymap itself: the entries, no text", () => {
        const { engine, announcements, press } = setup();
        press("?", { shift: true });
        expect(announcements.at(-1)).toEqual({
            kind: "keymap",
            keymap: engine.get("keymap"),
            meta: { source: "keyboard" },
        });
        const strings = JSON.stringify(
            engine.get("keymap").map((entry) => entry.action),
        );
        // an action is an identifier for the app's words, never a sentence
        expect(strings).not.toMatch(/ /);
    });

    it("follows the app's keymap: keys dropped, replaced and bound to a command", () => {
        const directions: string[] = [];
        const { model, engine, press } = setup({
            keymap: (defaults, direction) => {
                directions.push(direction);
                return [
                    {
                        key: "j",
                        action: "next",
                        command: { command: "focus.next" },
                    },
                    {
                        key: "h",
                        action: "command",
                        command: {
                            command: "series.hide",
                            payload: { seriesId: "a" },
                        },
                    },
                    {
                        key: "Tab",
                        action: "next",
                        command: { command: "focus.next" },
                    },
                    ...defaults.filter((entry) => entry.action !== "help"),
                ];
            },
        });
        expect(engine.get("keymap")[0]?.key).toBe("j");
        // what no key can run is not listed: the keymap is what the keys do
        expect(engine.get("keymap").some((entry) => entry.key === "Tab")).toBe(
            false,
        );
        expect(engine.get("keymap")).toBe(engine.get("keymap"));
        expect(press("j").defaultPrevented).toBe(true);
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "a" });
        expect(engine.can("key", { key: "?" })).toBe(false);
        press("h");
        expect(model.is("series-hidden", { seriesId: "a" })).toBe(true);
        expect(model.get("focus")).toEqual({ level: "chart" });
        // Tab is never the chart's, whatever the keymap says
        expect(press("Tab").defaultPrevented).toBe(false);
        expect(engine.check("key", { key: "Tab" })).toMatchObject({
            ok: false,
            error: { code: "not_found" },
        });
        engine.adapter.setLayout({ direction: "rtl" });
        engine.get("keymap");
        expect(directions).toEqual(["ltr", "rtl"]);
    });

    it("never follows a remap's modifier on Enter, Space or Escape, nor lists it", () => {
        const { model, engine, press } = setup({
            keymap: (defaults) => [
                { key: "Enter", ctrl: true, action: "select" },
                { key: "Escape", shift: true, action: "out" },
                ...defaults,
            ],
        });
        expect(
            engine
                .get("keymap")
                .filter((entry) => ["Enter", " ", "Escape"].includes(entry.key))
                .every((entry) => entry.shift === false && !entry.ctrl),
        ).toBe(true);
        press("ArrowRight");
        press("Enter");
        expect(model.get("focus")).toMatchObject({ level: "point" });
        expect(press("Escape", { shift: true }).defaultPrevented).toBe(false);
        expect(press("Enter", { ctrl: true }).defaultPrevented).toBe(false);
        expect(model.get("focus")).toMatchObject({ level: "point" });
        expect(model.get("selection")).toEqual([]);
    });

    it("walks horizontal bars down the screen with Down and Up, across with the inline arrows", () => {
        const data = createChartData();
        const y = Float64Array.of(0, 1, 2);
        data.set(
            "north",
            { x: Float64Array.of(3, 5, 2), y },
            { sorted: false },
        );
        data.set(
            "south",
            { x: Float64Array.of(1, 2, 4), y },
            { sorted: false },
        );
        const document = (reversed?: boolean): ChartDocument => ({
            version: 1,
            axes: [
                {
                    id: "month",
                    dimension: "y",
                    scale: "band",
                    categories: ["jan", "feb", "mar"],
                    ...(reversed ? { reversed } : {}),
                },
                { id: "amount", dimension: "x", scale: "linear" },
            ],
            series: ["north", "south"].map((id) => ({
                id,
                kind: "bar" as const,
                xAxisId: "amount",
                yAxisId: "month",
            })),
        });
        const keys = (reversed?: boolean) => {
            const model = createChartModel(document(reversed), { data });
            const engine = createChartEngine({
                model,
                data,
                host: createFakeHost().host,
            });
            const element = fakeElement();
            engine.adapter.attach(element);
            const press = (key: string) =>
                element.dispatchEvent(
                    Object.assign(new Event("keydown", { cancelable: true }), {
                        key,
                        shiftKey: false,
                        ctrlKey: false,
                        metaKey: false,
                        altKey: false,
                    }),
                );
            return { model, engine, press };
        };
        const { model, engine, press } = keys();
        press("ArrowDown");
        expect(model.get("focus")).toEqual({
            level: "series",
            seriesId: "north",
        });
        press("Enter");
        press("ArrowDown");
        // the next category is the one below: the band axis reads top-down
        expect(model.get("focused-point")).toEqual({
            seriesId: "north",
            index: 1,
        });
        press("ArrowRight");
        expect(model.get("focused-point")).toEqual({
            seriesId: "south",
            index: 1,
        });
        press("ArrowUp");
        expect(model.get("focused-point")).toEqual({
            seriesId: "south",
            index: 0,
        });
        expect(
            engine.get("keymap").find((entry) => entry.action === "next")?.key,
        ).toBe("ArrowDown");
        // a reversed band axis reads bottom-up: Up is the next category
        const up = keys(true);
        expect(
            up.engine.get("keymap").find((entry) => entry.action === "next")
                ?.key,
        ).toBe("ArrowUp");
        // a chart with a series of another kind walks inline
        data.set("line", { x: Float64Array.of(1), y: Float64Array.of(0) });
        model.run("series.add", {
            id: "line",
            kind: "scatter",
            xAxisId: "amount",
            yAxisId: "month",
        });
        expect(
            engine.get("keymap").find((entry) => entry.action === "next")?.key,
        ).toBe("ArrowRight");
    });

    it("leaves a key alone while an input method composes with it", () => {
        const { model, element } = setup();
        const event = Object.assign(
            new Event("keydown", { cancelable: true }),
            { key: "Enter", isComposing: true },
        );
        element.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(model.get("focus")).toEqual({ level: "chart" });
    });

    it("a remap that returns no list, or things that are no entries, breaks no key", () => {
        const none = setup({ keymap: (() => undefined) as never });
        expect(none.engine.get("keymap")).toHaveLength(20);
        expect(none.press("ArrowRight").defaultPrevented).toBe(true);
        expect(none.model.get("focus")).toMatchObject({ level: "series" });
        const holes = setup({
            keymap: ((defaults: readonly unknown[]) => [
                null,
                3,
                { action: "next" },
                { key: "x", action: "command", command: null },
                ...defaults,
            ]) as never,
        });
        expect(holes.engine.get("keymap")).toHaveLength(21);
        expect(holes.engine.run("key", { key: "q" })).toMatchObject({
            ok: false,
            error: { code: "not_found" },
        });
        expect(holes.press("x").defaultPrevented).toBe(true);
        expect(holes.press("ArrowRight").defaultPrevented).toBe(true);
        expect(holes.model.get("focus")).toMatchObject({ level: "series" });
    });

    it("wraps and remembers when the model is told to", () => {
        const { model, press } = setup({
            navigation: { wrap: true, remember: true },
        });
        press("ArrowLeft");
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "c" });
        press("ArrowRight");
        expect(model.get("focus")).toEqual({ level: "series", seriesId: "a" });
        press("Enter");
        press("ArrowLeft");
        expect(model.get("focused-point")?.index).toBe(999);
        press("Escape");
        press("Escape");
        press("Enter");
        press("Enter");
        expect(model.get("focused-point")).toEqual({
            seriesId: "a",
            index: 999,
        });
    });

    it("a model with no data keeps its other keys: the moves are refused, nothing throws", () => {
        const { data } = createFixture();
        const model = createChartModel(DOCUMENT, {
            extentOf: dataExtentOf(data),
        });
        const engine = createChartEngine({
            model,
            data,
            host: createFakeHost().host,
        });
        expect(engine.run("key", { key: "ArrowRight" }).ok).toBe(true);
        expect(model.get("focus")).toEqual({ level: "chart" });
        model.run("point.focus", { seriesId: "a", index: 3 });
        engine.run("key", { key: "Enter" });
        expect(model.get("selection")).toHaveLength(1);
    });

    it("tracks the plot's DOM focus as view state", () => {
        const { engine, element } = setup();
        const changes: string[] = [];
        engine.subscribe((change) => changes.push(change));
        element.dispatchEvent(new Event("focus"));
        expect(engine.is("focused")).toBe(true);
        element.dispatchEvent(new Event("blur"));
        expect(engine.is("focused")).toBe(false);
        expect(changes).toEqual(["focus", "focus"]);
        expect(engine.run("key", { key: "q" }).ok).toBe(false);
    });

    it("is focused from the start on an element that has the focus already", () => {
        const { model, data } = createFixture();
        const engine = createChartEngine({
            model,
            data,
            host: createFakeHost().host,
        });
        // an engine that replaces another on the same plot: no focus event comes
        const element = fakeElement();
        Object.defineProperty(element, "ownerDocument", {
            value: { activeElement: element },
        });
        const detach = engine.adapter.attach(element);
        expect(engine.is("focused")).toBe(true);
        detach();
        expect(engine.is("focused")).toBe(false);
    });

    it("turns a pointer focus into a keyboard focus at the first key", () => {
        const { engine, element, press } = setup();
        element.dispatchEvent(new Event("focus"));
        expect(engine.is("focus-visible")).toBe(false);
        press("ArrowRight");
        expect(engine.is("focus-visible")).toBe(true);
        element.dispatchEvent(new Event("blur"));
        expect(engine.is("focus-visible")).toBe(false);
    });

    it("announces a selection by pointer too, but not a pointer zoom", () => {
        const { model, announcements } = setup();
        model.run("selection.set", { points: [{ seriesId: "a", index: 3 }] });
        expect(announcements.at(-1)?.kind).toBe("selection");
        // the commit's meta rides along: an app can stay quiet for its own changes
        expect(announcements.at(-1)?.meta).toEqual({});
        const count = announcements.length;
        model.run("viewport.zoom", { axisId: "x", domain: [0, 5000] });
        model.run(
            "viewport.zoom",
            { axisId: "x", domain: [0, 4000] },
            { transient: true },
        );
        expect(announcements).toHaveLength(count);
    });
});
