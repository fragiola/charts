// A pan on a log axis moves by a ratio (Issue #34): equal ratios are equal distances there, so a
// drag keeps the value under the pointer and Shift+arrow keeps the axis as far zoomed as it was.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type { CommandEvent } from "../../src/model/create-chart-model.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";

function setup() {
    const data = createChartData();
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "log" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
        },
        { data },
    );
    const x = new Float64Array(41).map((_, i) => 10 ** (i / 10));
    data.set("a", { x, y: x.map((_, i) => i) });
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({
        insets: { top: 10, bottom: 30, start: 50, end: 10 },
    });
    const element = fakeElement();
    engine.adapter.attach(element);
    const events: CommandEvent[] = [];
    model.subscribe((event) => events.push(event));
    const send = (type: string, fields: Record<string, unknown>) =>
        element.dispatchEvent(input(type, fields));
    const valueAt = (pixel: number) => {
        const scale = engine.get("view").axisBy.x?.scale;
        if (scale?.kind !== "log") throw new Error("no log scale");
        return scale.invert(pixel);
    };
    return { model, engine, fake, events, send, valueAt };
}

describe("a pan on a log axis", () => {
    it("by the pointer keeps the value under it, and the ratio of the domain", () => {
        const { model, fake, events, send, valueAt } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [10, 100] });
        const held = valueAt(600);
        send("pointerdown", { clientX: 600, clientY: 200 });
        send("pointermove", { clientX: 400, clientY: 200 });
        fake.frame();
        expect(valueAt(400)).toBeCloseTo(held, 6);
        send("pointerup", { clientX: 400, clientY: 200 });
        expect(valueAt(400)).toBeCloseTo(held, 6);
        const [d0, d1] = model.get("viewport").x ?? [0, 0];
        expect(d1 / d0).toBeCloseTo(10, 9);
        expect(d0).toBeGreaterThan(10);
        // the app's zoom, a transient step, then the gesture's one commit
        expect(
            events.map((event) => [event.command, event.transient ?? false]),
        ).toEqual([
            ["viewport.zoom", false],
            ["viewport.zoom", true],
            ["viewport.zoom", false],
        ]);
    });

    it("by Shift+arrow moves a tenth of the view's ratio, and stops at the extent", () => {
        const { model, engine } = setup();
        model.run("viewport.zoom", { axisId: "x", domain: [10, 100] });
        engine.run("key", { key: "ArrowRight", shift: true });
        const [d0, d1] = model.get("viewport").x ?? [0, 0];
        expect(d0).toBeCloseTo(10 * 10 ** 0.1, 9);
        expect(d1).toBeCloseTo(100 * 10 ** 0.1, 9);
        for (let i = 0; i < 11; i++) {
            engine.run("key", { key: "ArrowLeft", shift: true });
        }
        // at the extent's start (1): still one decade wide
        const [e0, e1] = model.get("viewport").x ?? [0, 0];
        expect(e0).toBeCloseTo(1, 9);
        expect(e1).toBeCloseTo(10, 9);
    });
});
