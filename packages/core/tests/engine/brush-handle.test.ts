// The brush's handles (Issue #17): an element that drags, or moves by keys, one end of the
// brush's range on an axis, through `brush.set`; and a range on a band axis has pixels.
import { describe, expect, it } from "vitest";
import { axisPixel } from "../../src/engine/axis-pixel.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import {
    type CommandEvent,
    createChartModel,
} from "../../src/model/create-chart-model.ts";
import { createFixture } from "../fixtures/chart.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

/** An attached engine on the fixture (plot x 50..990), with a brush on x and a handle on an end. */
function setup(edge: "start" | "end") {
    const { model, data } = createFixture();
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS });
    const plot = fakeElement();
    engine.adapter.attach(plot);
    model.run("brush.set", {
        ranges: [{ axisId: "x", range: [200_000, 400_000] }],
    });
    const handle = fakeElement();
    const detach = engine.adapter.attachBrushHandle(handle, {
        axisId: "x",
        edge,
    });
    const events: CommandEvent[] = [];
    model.subscribe((event) => events.push(event));
    const send = (type: string, fields: Record<string, unknown> = {}) => {
        const event = input(type, fields);
        handle.dispatchEvent(event);
        return event;
    };
    const axis = engine.get("view").axisBy.x;
    if (!axis || axis.scale.kind === "band") throw new Error("no axis");
    return { model, engine, handle, plot, detach, events, send, axis };
}

const range = (model: ReturnType<typeof setup>["model"]) =>
    model.get("brush")?.ranges[0]?.range;

describe("a brush handle", () => {
    it("drags its end of the range: transient steps, then one commit", () => {
        const { model, engine, events, send, axis } = setup("end");
        const from = axisPixel(axis, 400_000);
        send("pointerdown", { clientX: from, clientY: 100 });
        expect(engine.is("brushing")).toBe(false);
        send("pointermove", { clientX: from + 100, clientY: 100 });
        expect(engine.is("brushing")).toBe(true);
        send("pointermove", { clientX: from + 200, clientY: 100 });
        send("pointerup", { clientX: from + 200, clientY: 100 });
        expect(engine.is("brushing")).toBe(false);
        expect(events.map((event) => [event.command, event.transient])).toEqual(
            [
                ["brush.set", true],
                ["brush.set", true],
                ["brush.set", false],
            ],
        );
        expect(range(model)?.[0]).toBe(200_000);
        expect(range(model)?.[1]).toBeCloseTo(
            axis.scale.invert(from + 200) as number,
            6,
        );
    });

    it("never comes within a keyboard step of the other end, nor passes the plot's edge", () => {
        const { model, send, axis } = setup("start");
        send("pointerdown", { clientX: 300, clientY: 100 });
        send("pointermove", { clientX: 5000, clientY: 100 });
        // a hundredth of the plot (9.4 px) from the end: the range keeps a width
        expect(range(model)?.[0]).toBeCloseTo(
            axis.scale.invert(axisPixel(axis, 400_000) - 9.4) as number,
            3,
        );
        expect(range(model)?.[1]).toBe(400_000);
        send("pointermove", { clientX: -5000, clientY: 100 });
        send("pointerup", { clientX: -5000, clientY: 100 });
        expect(range(model)).toEqual([0, 400_000]);
    });

    it("keeps its press and its keys from the plot", () => {
        const { model, engine, plot, handle, events, send } = setup("end");
        // the handle is inside the plot: its events bubble there unless it stops them
        const down = send("pointerdown", { clientX: 300, clientY: 100 });
        expect(down.cancelBubble).toBe(true);
        send("pointerup", { clientX: 300, clientY: 100 });
        // a press that did not move commits nothing
        expect(events).toEqual([]);
        expect(engine.is("panning")).toBe(false);
        const key = send("keydown", { key: "ArrowRight" });
        expect(key.cancelBubble).toBe(true);
        expect(key.defaultPrevented).toBe(true);
        expect(model.get("focused-point")).toBeNull();
        expect(plot).not.toBe(handle);
    });

    it("moves by the arrow keys (a hundredth of the plot, a tenth with Shift), Home and End", () => {
        const { model, send, axis } = setup("end");
        const at = axisPixel(axis, 400_000);
        send("keydown", { key: "ArrowRight" });
        expect(range(model)?.[1]).toBeCloseTo(
            axis.scale.invert(at + 9.4) as number,
            3,
        );
        send("keydown", { key: "ArrowLeft", shiftKey: true });
        expect(range(model)?.[1]).toBeCloseTo(
            axis.scale.invert(at + 9.4 - 94) as number,
            3,
        );
        send("keydown", { key: "End" });
        expect(range(model)?.[1]).toBeCloseTo(999_000, 3);
        send("keydown", { key: "Home" });
        // the end stays a keyboard step past the start: Home does not collapse the range
        expect(range(model)?.[0]).toBe(200_000);
        expect(range(model)?.[1]).toBeCloseTo(
            axis.scale.invert(axisPixel(axis, 200_000) + 9.4) as number,
            3,
        );
        const other = send("keydown", { key: "a" });
        expect(other.defaultPrevented).toBe(false);
    });

    it("leaves an arrow with Alt, Ctrl or Command to the browser", () => {
        const { model, send } = setup("end");
        for (const modifier of ["altKey", "ctrlKey", "metaKey"]) {
            const event = send("keydown", {
                key: "ArrowLeft",
                [modifier]: true,
            });
            // Alt+ArrowLeft is the browser's Back
            expect(event.defaultPrevented, modifier).toBe(false);
        }
        expect(range(model)).toEqual([200_000, 400_000]);
    });

    it("does nothing without a brush, and detaches", () => {
        const { model, handle, detach, events, send } = setup("end");
        model.run("brush.clear", {});
        events.length = 0;
        send("pointerdown", { clientX: 300, clientY: 100 });
        send("pointermove", { clientX: 400, clientY: 100 });
        send("pointerup", { clientX: 400, clientY: 100 });
        send("keydown", { key: "ArrowRight" });
        expect(events).toEqual([]);
        detach();
        expect(
            [...handle.listening.values()].every((set) => set.size === 0),
        ).toBe(true);
    });
    it("is a slider: Home is the axis' lowest value and Up raises the value, wherever they are drawn", () => {
        const { model, data } = createFixture();
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.setLayout({ insets: INSETS });
        engine.adapter.attach(fakeElement());
        const y = engine.get("view").axisBy.y;
        if (!y || y.scale.kind === "band") throw new Error("no axis");
        const [low, high] = y.domain;
        const span = high - low;
        model.run("brush.set", {
            ranges: [
                {
                    axisId: "y",
                    range: [low + span * 0.4, low + span * 0.6],
                },
            ],
        });
        const ends = () => model.get("brush")?.ranges[0]?.range ?? [0, 0];
        const start = fakeElement();
        engine.adapter.attachBrushHandle(start, { axisId: "y", edge: "start" });
        const end = fakeElement();
        engine.adapter.attachBrushHandle(end, { axisId: "y", edge: "end" });
        // a y axis grows upwards: its lowest value is at the plot's bottom
        start.dispatchEvent(input("keydown", { key: "Home" }));
        expect(ends()[0]).toBeCloseTo(low, 6);
        end.dispatchEvent(input("keydown", { key: "End" }));
        expect(ends()[1]).toBeCloseTo(high, 6);
        end.dispatchEvent(input("keydown", { key: "ArrowDown" }));
        const lowered = ends()[1];
        expect(lowered).toBeLessThan(high);
        // across the axis, Right raises and Left lowers, as on any slider
        end.dispatchEvent(input("keydown", { key: "ArrowRight" }));
        expect(ends()[1]).toBeCloseTo(high, 6);
        end.dispatchEvent(input("keydown", { key: "ArrowLeft" }));
        expect(ends()[1]).toBeCloseTo(lowered, 6);

        // on an x axis, Up raises and Down lowers
        const x = setup("end");
        const before = range(x.model)?.[1] as number;
        x.send("keydown", { key: "ArrowUp" });
        expect(range(x.model)?.[1]).toBeGreaterThan(before);
        x.send("keydown", { key: "ArrowDown" });
        expect(range(x.model)?.[1]).toBeCloseTo(before, 3);
    });

    it("ends its drag when the pointer's capture is lost", () => {
        const { model, engine, events, send, axis } = setup("end");
        const from = axisPixel(axis, 400_000);
        send("pointerdown", { clientX: from, clientY: 100, pointerId: 7 });
        send("pointermove", {
            clientX: from + 100,
            clientY: 100,
            pointerId: 7,
        });
        expect(engine.is("brushing")).toBe(true);
        // no pointerup comes: the capture went elsewhere
        send("lostpointercapture", { pointerId: 7 });
        expect(engine.is("brushing")).toBe(false);
        expect(events.at(-1)?.transient).toBe(false);
        const kept = range(model)?.[1];
        // the handle takes the next press
        send("pointerdown", {
            clientX: from + 100,
            clientY: 100,
            pointerId: 8,
        });
        send("pointermove", {
            clientX: from + 150,
            clientY: 100,
            pointerId: 8,
        });
        send("pointerup", { clientX: from + 150, clientY: 100, pointerId: 8 });
        expect(range(model)?.[1]).toBeGreaterThan(kept as number);
    });

    it("keys move over the axis' whole extent, outside a zoomed view too", () => {
        const { model, send, axis } = setup("end");
        model.run("viewport.zoom", {
            axisId: "x",
            factor: 0.25,
            around: 300_000,
        });
        const [shown0, shown1] = model.get("viewport").x ?? [0, 0];
        expect(shown1).toBeLessThan(999_000);
        // End is the axis' highest value, past the view
        send("keydown", { key: "End" });
        expect(range(model)?.[1]).toBeCloseTo(999_000, 3);
        // an arrow from there moves a step, still outside the view
        send("keydown", { key: "ArrowLeft" });
        const stepped = range(model)?.[1] as number;
        expect(stepped).toBeLessThan(999_000);
        expect(stepped).toBeGreaterThan(shown1);
        // Home: the lowest the end may go, a step past the start, below the view
        send("keydown", { key: "Home" });
        expect(range(model)?.[1]).toBeGreaterThan(200_000);
        expect(range(model)?.[1]).toBeLessThan(shown0);
        expect(axis.scale.kind).toBe("time");
    });

    it("snaps to bands on a band axis, keeping one band at least", () => {
        const { model, data } = createFixture();
        const bands = createChartModel(
            {
                version: 1,
                axes: [
                    {
                        id: "month",
                        dimension: "x",
                        scale: "band",
                        categories: ["a", "b", "c", "d", "e", "f", "g", "h"],
                    },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [
                    { id: "a", kind: "bar", xAxisId: "month", yAxisId: "y" },
                ],
            },
            { data },
        );
        expect(model).toBeDefined();
        const engine = createChartEngine({
            model: bands,
            data,
            host: createFakeHost().host,
        });
        engine.adapter.setLayout({ insets: INSETS });
        const plot = fakeElement();
        engine.adapter.attach(plot);
        const start = fakeElement();
        engine.adapter.attachBrushHandle(start, {
            axisId: "month",
            edge: "start",
        });
        const end = fakeElement();
        engine.adapter.attachBrushHandle(end, { axisId: "month", edge: "end" });
        bands.run("brush.set", {
            ranges: [{ axisId: "month", range: [2.3, 4.6] }],
        });
        const ends = () => bands.get("brush")?.ranges[0]?.range;
        start.dispatchEvent(input("keydown", { key: "ArrowRight" }));
        // a band a press, onto a band's edge
        expect(ends()).toEqual([3, 4.6]);
        end.dispatchEvent(input("keydown", { key: "Home" }));
        expect(ends()).toEqual([3, 4]);
        end.dispatchEvent(input("keydown", { key: "End" }));
        expect(ends()).toEqual([3, 8]);
        // a drag lands on the nearest band edge
        const axis = engine.get("view").axisBy.month;
        if (!axis) throw new Error("no axis");
        const at = axisPixel(axis, 5.4);
        end.dispatchEvent(input("pointerdown", { clientX: at, clientY: 100 }));
        end.dispatchEvent(input("pointermove", { clientX: at, clientY: 100 }));
        end.dispatchEvent(input("pointerup", { clientX: at, clientY: 100 }));
        expect(ends()).toEqual([3, 5]);
        start.dispatchEvent(input("keydown", { key: "End" }));
        expect(ends()).toEqual([4, 5]);
    });
});

describe("the brush's body", () => {
    function body() {
        const fixture = setup("end");
        const element = fakeElement();
        const detach = fixture.engine.adapter.attachBrushBody(element);
        const send = (type: string, fields: Record<string, unknown> = {}) => {
            const event = input(type, fields);
            element.dispatchEvent(event);
            return event;
        };
        return { ...fixture, element, detach, send };
    }

    it("drags the range as it is: transient steps, one commit, its press its own", () => {
        const { model, engine, events, send, axis } = body();
        const from = axisPixel(axis, 300_000);
        const down = send("pointerdown", { clientX: from, clientY: 100 });
        expect(down.cancelBubble).toBe(true);
        send("pointermove", { clientX: from + 94, clientY: 100 });
        expect(engine.is("brushing")).toBe(true);
        expect(engine.is("panning")).toBe(false);
        send("pointerup", { clientX: from + 94, clientY: 100 });
        expect(engine.is("brushing")).toBe(false);
        expect(events.map((event) => [event.command, event.transient])).toEqual(
            [
                ["brush.set", true],
                ["brush.set", false],
            ],
        );
        const [start, end] = range(model) ?? [0, 0];
        expect(start).toBeCloseTo(
            axis.scale.invert(axisPixel(axis, 200_000) + 94) as number,
            3,
        );
        expect(end - start).toBeCloseTo(200_000, 3);
    });

    it("stays inside the axis' whole extent, keeping its width", () => {
        const { model, send, axis } = body();
        const from = axisPixel(axis, 300_000);
        send("pointerdown", { clientX: from, clientY: 100 });
        send("pointermove", { clientX: from + 5000, clientY: 100 });
        send("pointerup", { clientX: from + 5000, clientY: 100 });
        const [start, end] = range(model) ?? [0, 0];
        expect(end).toBeCloseTo(999_000, 3);
        expect(end - start).toBeCloseTo(200_000, 3);
    });

    it("moves by the keys: a step, a tenth with Shift, Home and End to the extent's ends", () => {
        const { model, send, axis } = body();
        const key = send("keydown", { key: "ArrowRight" });
        expect(key.cancelBubble).toBe(true);
        expect(key.defaultPrevented).toBe(true);
        expect(range(model)?.[0]).toBeCloseTo(
            axis.scale.invert(axisPixel(axis, 200_000) + 9.4) as number,
            3,
        );
        send("keydown", { key: "ArrowDown", shiftKey: true });
        expect(range(model)?.[0]).toBeCloseTo(
            axis.scale.invert(axisPixel(axis, 200_000) + 9.4 - 94) as number,
            3,
        );
        send("keydown", { key: "Home" });
        expect(range(model)?.[0]).toBeCloseTo(0, 3);
        expect(range(model)?.[1]).toBeCloseTo(200_000, 3);
        send("keydown", { key: "End" });
        expect(range(model)?.[1]).toBeCloseTo(999_000, 3);
        expect(send("keydown", { key: "a" }).defaultPrevented).toBe(false);
        expect(
            send("keydown", { key: "ArrowLeft", ctrlKey: true })
                .defaultPrevented,
        ).toBe(false);
    });

    it("does nothing without a brush, and detaches", () => {
        const { model, element, detach, events, send } = body();
        model.run("brush.clear", {});
        events.length = 0;
        send("pointerdown", { clientX: 300, clientY: 100 });
        send("pointermove", { clientX: 400, clientY: 100 });
        send("pointerup", { clientX: 400, clientY: 100 });
        send("keydown", { key: "ArrowRight" });
        expect(events).toEqual([]);
        detach();
        expect(
            [...element.listening.values()].every((set) => set.size === 0),
        ).toBe(true);
    });
});
