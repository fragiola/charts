// Gestures on pointer and touch: the brush on two axes, what a plain drag does, pointer capture,
// `touch-action`, pinch and touch pan, and a following axis that keeps following (Issue #11).
// Synthetic pointer events only: what a person verifies on real devices is in
// docs/touch-devices-pass.md.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import {
    type ChartEngineOptions,
    createChartEngine,
} from "../../src/engine/chart-engine.ts";
import type { CommandEvent } from "../../src/model/create-chart-model.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFixture } from "../fixtures/chart.ts";
import {
    createFakeHost,
    type FakeElement,
    fakeElement,
    input,
} from "../fixtures/fake-host.ts";

const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };

/** An attached engine on the fixture: element 1000 × 400, plot x 50..990, y 10..370. */
function setup(options: Partial<ChartEngineOptions> = {}) {
    const { model, data } = createFixture();
    const fake = createFakeHost();
    const engine = createChartEngine({
        model,
        data,
        host: fake.host,
        ...options,
    });
    engine.adapter.setLayout({ insets: INSETS });
    const element = fakeElement();
    const detach = engine.adapter.attach(element);
    const events: CommandEvent[] = [];
    model.subscribe((event) => events.push(event));
    const send = (type: string, fields: Record<string, unknown>) =>
        element.dispatchEvent(input(type, fields));
    const touch = (type: string, pointerId: number, x: number, y = 200) =>
        send(type, {
            pointerType: "touch",
            pointerId,
            clientX: x,
            clientY: y,
        });
    return { model, data, engine, fake, element, detach, events, send, touch };
}

const commands = (events: readonly CommandEvent[]) =>
    events.map((event) => [event.command, event.transient]);

describe("the brush gesture", () => {
    it("ranges over the brush axes: an x and a y axis draw a rectangle", () => {
        const { model, engine, fake, events, send } = setup({
            brushAxisIds: ["x", "y"],
        });
        send("pointerdown", { clientX: 200, clientY: 100, shiftKey: true });
        send("pointermove", { clientX: 400, clientY: 300 });
        fake.frame();
        expect(engine.is("brushing")).toBe(true);
        send("pointerup", { clientX: 400, clientY: 300 });
        expect(commands(events)).toEqual([
            ["brush.set", true],
            ["brush.set", false],
        ]);
        const { axisBy } = engine.get("view");
        const x = axisBy.x?.scale;
        const y = axisBy.y?.scale;
        if (!x || !y || x.kind === "band" || y.kind === "band")
            throw new Error("no scales");
        const ranges = model.get("brush")?.ranges ?? [];
        expect(ranges.map((range) => range.axisId)).toEqual(["x", "y"]);
        expect(ranges[0]?.range[0]).toBeCloseTo(x.invert(200), 6);
        expect(ranges[0]?.range[1]).toBeCloseTo(x.invert(400), 6);
        // the y axis runs up: the lower pixel is the higher value, and the range is ascending
        expect(ranges[1]?.range[0]).toBeCloseTo(y.invert(300), 6);
        expect(ranges[1]?.range[1]).toBeCloseTo(y.invert(100), 6);
    });

    it("zooms to the brush only when the app runs the command", () => {
        const { model, fake, send } = setup({ brushAxisIds: ["x", "y"] });
        send("pointerdown", { clientX: 200, clientY: 100, shiftKey: true });
        send("pointermove", { clientX: 400, clientY: 300 });
        fake.frame();
        send("pointerup", { clientX: 400, clientY: 300 });
        expect(model.get("viewport")).toEqual({});
        const brush = model.get("brush");
        expect(model.run("viewport.fit", { to: "brush" }).ok).toBe(true);
        const viewport = model.get("viewport");
        expect(viewport.x).toEqual(brush?.ranges[0]?.range);
        expect(viewport.y).toEqual(brush?.ranges[1]?.range);
    });

    it("a drag straight down is a brush when a brush axis runs along y", () => {
        const { model, fake, send } = setup({ brushAxisIds: ["y"] });
        send("pointerdown", { clientX: 300, clientY: 100, shiftKey: true });
        send("pointermove", { clientX: 300, clientY: 200 });
        fake.frame();
        send("pointerup", { clientX: 300, clientY: 200 });
        expect(model.get("brush")?.ranges.map((range) => range.axisId)).toEqual(
            ["y"],
        );
        // and it selected nothing: it was not a click
        expect(model.get("selection")).toEqual([]);
    });

    it("stays inside the plot when the captured pointer leaves it", () => {
        const { model, engine, fake, send } = setup();
        send("pointerdown", { clientX: 200, clientY: 200, shiftKey: true });
        send("pointermove", { clientX: 5000, clientY: 200 });
        fake.frame();
        send("pointerup", { clientX: 5000, clientY: 200 });
        const scale = engine.get("view").axisBy.x?.scale;
        if (!scale || scale.kind === "band") throw new Error("no scale");
        expect(model.get("brush")?.ranges[0]?.range[1]).toBeCloseTo(
            scale.invert(990),
            6,
        );
    });

    it("is what a plain drag does with dragAction brush, and Shift pans", () => {
        const { model, engine, fake, events, send } = setup({
            dragAction: "brush",
        });
        send("pointerdown", { clientX: 200, clientY: 200 });
        send("pointermove", { clientX: 300, clientY: 200 });
        fake.frame();
        expect(engine.is("brushing")).toBe(true);
        send("pointerup", { clientX: 300, clientY: 200 });
        expect(model.get("brush")?.ranges).toHaveLength(1);
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 600_000] });
        events.length = 0;
        send("pointerdown", { clientX: 500, clientY: 200, shiftKey: true });
        send("pointermove", { clientX: 400, clientY: 200 });
        fake.frame();
        expect(engine.is("panning")).toBe(true);
        send("pointerup", { clientX: 400, clientY: 200 });
        expect(commands(events)).toEqual([
            ["viewport.pan", true],
            ["viewport.pan", false],
        ]);
    });
});

describe("touch-action and pointer capture", () => {
    const styleOf = (element: FakeElement) =>
        (
            element as unknown as {
                style: { getPropertyValue(name: string): string };
            }
        ).style.getPropertyValue("touch-action");

    it("keeps every touch by default, and leaves the page's scroll when told", () => {
        expect(styleOf(setup().element)).toBe("none");
        const { element, detach } = setup({ touchAction: "pan-y" });
        expect(styleOf(element)).toBe("pan-y");
        detach();
        expect(styleOf(element)).toBe("");
    });

    it("captures the pointer of a drag and releases it at its end", () => {
        const { element, send } = setup();
        send("pointerdown", { pointerId: 7, clientX: 300, clientY: 200 });
        expect([...element.captured]).toEqual([7]);
        send("pointerup", { pointerId: 7, clientX: 300, clientY: 200 });
        expect([...element.captured]).toEqual([]);
    });

    it("captures both fingers of a pinch, so a finger off the plot still ends it", () => {
        const { element, engine, touch } = setup();
        touch("pointerdown", 1, 450);
        touch("pointerdown", 2, 550);
        expect([...element.captured].sort()).toEqual([1, 2]);
        expect(engine.is("zooming")).toBe(true);
        touch("pointerup", 2, 2000);
        touch("pointerup", 1, -500);
        expect([...element.captured]).toEqual([]);
        expect(engine.is("zooming")).toBe(false);
    });

    it("a pointer that cannot be captured does not break the gesture", () => {
        const { element, engine, fake, send } = setup();
        element.setPointerCapture = () => {
            throw new Error("InvalidPointerId");
        };
        element.releasePointerCapture = () => {
            throw new Error("NotFoundError");
        };
        send("pointerdown", { clientX: 200, clientY: 200, shiftKey: true });
        send("pointermove", { clientX: 300, clientY: 200 });
        fake.frame();
        expect(engine.is("brushing")).toBe(true);
        send("pointerup", { clientX: 300, clientY: 200 });
        expect(engine.is("brushing")).toBe(false);
    });

    it("a drag whose capture is lost ends there: the release went to another element", () => {
        const { model, engine, fake, events, send } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 600_000] });
        events.length = 0;
        send("pointerdown", { pointerId: 7, clientX: 500, clientY: 200 });
        send("pointermove", { pointerId: 7, clientX: 450, clientY: 200 });
        fake.frame();
        expect(engine.is("panning")).toBe(true);
        // no pointerup comes: something else took the pointer
        send("lostpointercapture", {
            pointerId: 7,
            clientX: 450,
            clientY: 200,
        });
        expect(engine.is("panning")).toBe(false);
        expect(commands(events)).toEqual([
            ["viewport.pan", true],
            ["viewport.pan", false],
        ]);
        // the chart is not stuck in the lost drag: the next one pans
        events.length = 0;
        send("pointerdown", { pointerId: 7, clientX: 500, clientY: 200 });
        send("pointermove", { pointerId: 7, clientX: 450, clientY: 200 });
        fake.frame();
        expect(engine.is("panning")).toBe(true);
        send("pointerup", { pointerId: 7, clientX: 450, clientY: 200 });
        // the capture let go by a release is no second end
        send("lostpointercapture", {
            pointerId: 7,
            clientX: 450,
            clientY: 200,
        });
        expect(commands(events)).toEqual([
            ["viewport.pan", true],
            ["viewport.pan", false],
        ]);
    });

    it("a pinch whose finger loses its capture ends, and is not a tap", () => {
        const { model, engine, touch } = setup();
        model.run("selection.set", { points: [{ seriesId: "a", index: 3 }] });
        touch("pointerdown", 1, 450);
        touch("pointerdown", 2, 550);
        expect(engine.is("zooming")).toBe(true);
        touch("lostpointercapture", 2, 550);
        expect(engine.is("zooming")).toBe(false);
        touch("lostpointercapture", 1, 450);
        expect(model.get("selection")).toEqual([{ seriesId: "a", index: 3 }]);
        // and a new touch starts clean
        touch("pointerdown", 3, 500);
        expect(engine.is("zooming")).toBe(false);
    });

    it("a cancelled press is not a click: the browser took the touch for its scroll", () => {
        const { model, touch } = setup({ touchAction: "pan-y" });
        model.run("selection.set", { points: [{ seriesId: "a", index: 3 }] });
        touch("pointerdown", 1, 500);
        touch("pointercancel", 1, 500);
        expect(model.get("selection")).toEqual([{ seriesId: "a", index: 3 }]);
    });

    it("a cancelled pan keeps what it panned, as one commit", () => {
        const { model, engine, fake, events, touch } = setup({
            touchAction: "pan-y",
        });
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 600_000] });
        events.length = 0;
        touch("pointerdown", 1, 500);
        touch("pointermove", 1, 450);
        fake.frame();
        expect(engine.is("panning")).toBe(true);
        touch("pointercancel", 1, 450);
        expect(engine.is("panning")).toBe(false);
        expect(commands(events)).toEqual([
            ["viewport.pan", true],
            ["viewport.pan", false],
        ]);
        expect(model.get("viewport").x?.[0]).toBeGreaterThan(400_000);
    });

    it("a cancelled pan ends where its last step left it: no jump to a move never drawn", () => {
        const { model, fake, events, touch } = setup({ touchAction: "pan-y" });
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 600_000] });
        touch("pointerdown", 1, 500);
        touch("pointermove", 1, 450);
        fake.frame();
        const applied = model.get("viewport").x;
        events.length = 0;
        // the finger went on, no frame drew it, and the browser took the touch for its scroll
        touch("pointermove", 1, 200);
        touch("pointercancel", 1, 200);
        expect(model.get("viewport").x).toEqual(applied);
        // the gesture still ends with its one commit that is not transient
        expect(
            events.map((event) => [
                event.command,
                event.transient,
                event.payload,
            ]),
        ).toEqual([["viewport.pan", false, { axisId: "x", by: 0 }]]);
    });
});

describe("touch pan and pinch", () => {
    it("one finger pans a zoomed axis", () => {
        const { model, fake, touch } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 600_000] });
        touch("pointerdown", 1, 500);
        touch("pointermove", 1, 400);
        fake.frame();
        touch("pointerup", 1, 400);
        expect(model.get("viewport").x?.[0]).toBeCloseTo(
            400_000 + (100 / 940) * 200_000,
            0,
        );
    });

    it("a tap hovers its point and selects it, and the hover stays when the finger lifts", () => {
        const { model, engine, fake, touch, send } = setup();
        touch("pointerdown", 1, 500);
        touch("pointermove", 1, 500);
        fake.frame();
        touch("pointerup", 1, 500);
        // a lifted finger leaves the element too
        send("pointerleave", { pointerType: "touch", pointerId: 1 });
        fake.frame();
        expect(engine.get("hover")?.target).not.toBeNull();
        expect(model.get("selection")).toHaveLength(1);
        // a mouse that leaves clears it
        send("pointerleave", {});
        expect(engine.get("hover")).toBeNull();
    });

    it("a second finger ends the first one's pan with its commit, then the two zoom", () => {
        const { model, engine, fake, events, touch } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 600_000] });
        events.length = 0;
        touch("pointerdown", 1, 500);
        touch("pointermove", 1, 450);
        fake.frame();
        expect(engine.is("panning")).toBe(true);
        touch("pointerdown", 2, 600);
        expect(engine.is("panning")).toBe(false);
        expect(engine.is("zooming")).toBe(true);
        expect(commands(events)).toEqual([
            ["viewport.pan", true],
            ["viewport.pan", false],
        ]);
        const before = model.get("viewport").x ?? [0, 0];
        touch("pointermove", 1, 350);
        touch("pointermove", 2, 700);
        fake.frame();
        touch("pointerup", 2, 700);
        const after = model.get("viewport").x ?? [0, 0];
        // the fingers spread: a shorter span
        expect(after[1] - after[0]).toBeLessThan(before[1] - before[0]);
        expect(engine.is("zooming")).toBe(false);
        // the gesture's one non-transient commit
        const last = events[events.length - 1];
        expect([last?.command, last?.transient]).toEqual([
            "viewport.zoom",
            false,
        ]);
        // the finger left on the plot does not pan
        events.length = 0;
        touch("pointermove", 1, 200);
        fake.frame();
        touch("pointerup", 1, 200);
        expect(events).toEqual([]);
    });

    it("a second finger on a press that had not moved is not a tap", () => {
        const { model, touch } = setup();
        touch("pointerdown", 1, 500);
        touch("pointerdown", 2, 600);
        touch("pointerup", 2, 600);
        touch("pointerup", 1, 500);
        expect(model.get("selection")).toEqual([]);
    });

    it("a third finger changes nothing, and a finger leaving three makes no jump", () => {
        const { model, engine, fake, events, touch } = setup();
        touch("pointerdown", 1, 450);
        touch("pointerdown", 2, 550);
        touch("pointerdown", 3, 800);
        expect(engine.is("panning")).toBe(false);
        touch("pointermove", 3, 900);
        fake.frame();
        // the third finger's move is not a zoom step
        expect(events).toEqual([]);
        // the second finger lifts: the pair is now the first and the third, far apart
        touch("pointerup", 2, 550);
        expect(engine.is("zooming")).toBe(true);
        touch("pointermove", 3, 900);
        fake.frame();
        expect(model.get("viewport")).toEqual({});
        touch("pointerup", 3, 900);
        expect(engine.is("zooming")).toBe(false);
        touch("pointerup", 1, 450);
        expect(engine.is("zooming")).toBe(false);
    });

    it("a pinch out past the whole extent stops there", () => {
        const { model, fake, touch } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [400_000, 600_000] });
        touch("pointerdown", 1, 300);
        touch("pointerdown", 2, 700);
        for (const gap of [100, 20, 4, 1]) {
            touch("pointermove", 1, 500 - gap / 2);
            touch("pointermove", 2, 500 + gap / 2);
            fake.frame();
        }
        touch("pointerup", 2, 500);
        touch("pointerup", 1, 500);
        expect(model.get("viewport")).toEqual({});
    });
});

describe("a following axis keeps following", () => {
    /** A stream zoomed to its last 100 points and following its end. */
    function stream(options: Partial<ChartEngineOptions> = {}) {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "linear" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [{ id: "s", kind: "line", xAxisId: "x", yAxisId: "y" }],
            },
            { extentOf: dataExtentOf(data) },
        );
        const count = 1000;
        data.set("s", {
            x: new Float64Array(count).map((_, i) => i),
            y: new Float64Array(count).map((_, i) => i % 7),
        });
        const fake = createFakeHost();
        const engine = createChartEngine({
            model,
            data,
            host: fake.host,
            announceData: false,
            ...options,
        });
        engine.adapter.setLayout({ insets: INSETS });
        const element = fakeElement();
        engine.adapter.attach(element);
        model.run("viewport.zoom", { axisId: "x", domain: [899, 999] });
        expect(model.is("axis-following", { axisId: "x" })).toBe(true);
        const append = (from: number, to: number) => {
            const x: number[] = [];
            for (let i = from; i < to; i++) x.push(i);
            data.append("s", { x, y: x.map((value) => value % 7) });
        };
        return { model, data, engine, fake, element, append };
    }

    it("through a keyboard zoom: it zooms around the data's end", () => {
        const { model, engine, append } = stream();
        engine.run("key", { key: "+" });
        expect(model.get("viewport").x?.[1]).toBe(999);
        expect(model.is("axis-following", { axisId: "x" })).toBe(true);
        engine.run("key", { key: "-" });
        expect(model.is("axis-following", { axisId: "x" })).toBe(true);
        append(1000, 1010);
        expect(model.get("viewport").x?.[1]).toBe(1009);
    });

    it("through a drag towards newer data while the data grows", () => {
        const { model, fake, element, append } = stream();
        element.dispatchEvent(
            input("pointerdown", { clientX: 500, clientY: 200 }),
        );
        element.dispatchEvent(
            input("pointermove", { clientX: 490, clientY: 200 }),
        );
        fake.frame();
        // the stream goes on under the drag: the policy waits for its end
        append(1000, 1050);
        element.dispatchEvent(
            input("pointermove", { clientX: 480, clientY: 200 }),
        );
        fake.frame();
        element.dispatchEvent(
            input("pointerup", { clientX: 480, clientY: 200 }),
        );
        expect(model.is("axis-following", { axisId: "x" })).toBe(true);
        expect(model.get("viewport").x?.[1]).toBe(1049);
        append(1050, 1060);
        expect(model.get("viewport").x?.[1]).toBe(1059);
    });

    it("but a drag back to older data stops it", () => {
        const { model, fake, element, append } = stream();
        element.dispatchEvent(
            input("pointerdown", { clientX: 500, clientY: 200 }),
        );
        element.dispatchEvent(
            input("pointermove", { clientX: 700, clientY: 200 }),
        );
        fake.frame();
        append(1000, 1050);
        element.dispatchEvent(
            input("pointerup", { clientX: 700, clientY: 200 }),
        );
        expect(model.is("axis-following", { axisId: "x" })).toBe(false);
        const end = model.get("viewport").x?.[1];
        expect(end).toBeLessThan(999);
        append(1050, 1060);
        expect(model.get("viewport").x?.[1]).toBe(end);
    });
});
