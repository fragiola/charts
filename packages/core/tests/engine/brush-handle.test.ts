// The brush's handles (Issue #17): an element that drags, or moves by keys, one end of the
// brush's range on an axis, through `brush.set`; and a range on a band axis has pixels.
import { describe, expect, it } from "vitest";
import { axisPixel } from "../../src/engine/axis-pixel.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { CommandEvent } from "../../src/model/create-chart-model.ts";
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

    it("never passes the other end, nor the plot's edge", () => {
        const { model, send } = setup("start");
        send("pointerdown", { clientX: 300, clientY: 100 });
        send("pointermove", { clientX: 5000, clientY: 100 });
        expect(range(model)).toEqual([400_000, 400_000]);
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
        // the end never passes the start
        expect(range(model)).toEqual([200_000, 200_000]);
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
});
