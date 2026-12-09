// An axis' `reversed` field (Issue #34): every axis kind runs against its usual direction (x from
// the reading direction's end, a value y from the top, a band y bottom-up), and its ticks, the
// marks, the hover, the brush and the keys follow. A band y axis reads top-down by default.
import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import type {
    AxisDescriptor,
    ChartDocument,
} from "../../src/model/chart-types.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createFakeHost, fakeElement, input } from "../fixtures/fake-host.ts";

/** element 1000 × 400, plot x 50..990, y 10..370 */
const INSETS = { top: 10, bottom: 30, start: 50, end: 10 };
const PLOT = { left: 50, right: 990, top: 10, bottom: 370 };

type Axis = Omit<AxisDescriptor, "id" | "dimension">;

function chart(
    x: Axis,
    y: Axis,
    kind: "line" | "bar" = "line",
    direction: "ltr" | "rtl" = "ltr",
) {
    const data = createChartData();
    const document: ChartDocument = {
        version: 1,
        axes: [
            { id: "x", dimension: "x", ...x },
            { id: "y", dimension: "y", ...y },
        ],
        series: [{ id: "a", kind, xAxisId: "x", yAxisId: "y" }],
    };
    const model = createChartModel(document, { data });
    const values = (axis: Axis) =>
        axis.scale === "band"
            ? [0, 1, 2]
            : axis.scale === "log"
              ? [1, 10, 100]
              : axis.scale === "time"
                ? [0, 1000, 2000]
                : [0, 5, 10];
    data.set(
        "a",
        { x: values(x), y: values(y) },
        { sorted: x.scale !== "band" || kind !== "bar" },
    );
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({ insets: INSETS, direction });
    const element = fakeElement();
    engine.adapter.attach(element);
    const send = (type: string, fields: Record<string, unknown>) =>
        element.dispatchEvent(input(type, fields));
    return { model, data, engine, fake, send };
}

/** The pixels of the series' first and last points along each dimension. */
function ends(engine: ReturnType<typeof chart>["engine"]) {
    const points = engine.get("view").series[0]?.points ?? new Float32Array();
    return {
        x: [points[0], points[points.length - 2]],
        y: [points[1], points[points.length - 1]],
    };
}

describe("an axis' reversed field", () => {
    it("runs every continuous kind against its usual direction, and its ticks follow", () => {
        for (const scale of ["linear", "time", "log"] as const) {
            const usual = chart({ scale }, { scale });
            expect(ends(usual.engine)).toEqual({
                x: [PLOT.left, PLOT.right],
                y: [PLOT.bottom, PLOT.top],
            });
            const flipped = chart(
                { scale, reversed: true },
                { scale, reversed: true },
            );
            expect(ends(flipped.engine)).toEqual({
                x: [PLOT.right, PLOT.left],
                y: [PLOT.top, PLOT.bottom],
            });
            const view = flipped.engine.get("view");
            for (const axis of view.axes) {
                const ticks = axis.ticks;
                expect(ticks.length).toBeGreaterThan(1);
                const first = ticks[0];
                const last = ticks.at(-1);
                if (!first || !last) throw new Error("no ticks");
                // ascending values, descending pixels on a reversed x, ascending on a reversed y
                expect(last.value).toBeGreaterThan(first.value);
                if (axis.dimension === "x") {
                    expect(last.position).toBeLessThan(first.position);
                } else {
                    expect(last.position).toBeGreaterThan(first.position);
                }
            }
        }
    });

    it("mirrors once more in a right-to-left page: a reversed x runs left to right there", () => {
        const { engine } = chart(
            { scale: "linear", reversed: true },
            { scale: "linear" },
            "line",
            "rtl",
        );
        // the insets mirror too: the plot is 10..950
        expect(ends(engine).x).toEqual([10, 950]);
    });

    it("reads a band y axis top-down, and bottom-up when reversed", () => {
        const topDown = chart(
            { scale: "linear" },
            { scale: "band", categories: ["a", "b", "c"] },
        );
        const [first, last] = ends(topDown.engine).y;
        expect(first).toBeLessThan(last as number);
        const ticks = topDown.engine.get("view").axisBy.y?.ticks ?? [];
        expect(ticks.map((tick) => tick.value)).toEqual([0, 1, 2]);
        expect(ticks[0]?.position).toBeLessThan(ticks[2]?.position as number);
        const bottomUp = chart(
            { scale: "linear" },
            { scale: "band", categories: ["a", "b", "c"], reversed: true },
        );
        const [low, high] = ends(bottomUp.engine).y;
        expect(low).toBeGreaterThan(high as number);
    });

    it("lays horizontal bars top-down by default; a reversed value axis grows them right to left", () => {
        const { engine } = chart(
            { scale: "linear", extent: [0, 10] },
            { scale: "band", categories: ["a", "b", "c"] },
            "bar",
        );
        const bars = engine.get("view").series[0]?.bars ?? [];
        expect(bars.map((bar) => bar.index)).toEqual([0, 1, 2]);
        expect(bars[0]?.y).toBeLessThan(bars[1]?.y as number);
        expect(bars[0]?.x).toBeCloseTo(PLOT.left);
        const flipped = chart(
            { scale: "linear", extent: [0, 10], reversed: true },
            { scale: "band", categories: ["a", "b", "c"] },
            "bar",
        );
        const [bar] = flipped.engine.get("view").series[0]?.bars ?? [];
        // the value 0 at the right: a bar of value 0 has no width, one of 10 fills the plot
        expect((bar?.x ?? 0) + (bar?.width ?? 0)).toBeCloseTo(PLOT.right);
        const last = flipped.engine.get("view").series[0]?.bars[2];
        expect(last?.x).toBeCloseTo(PLOT.left);
    });

    it("hangs vertical bars from the top on a reversed value axis, the first band on the right of a reversed band axis", () => {
        const { engine } = chart(
            { scale: "band", categories: ["a", "b", "c"], reversed: true },
            { scale: "linear", extent: [0, 10], reversed: true },
            "bar",
        );
        const bars = engine.get("view").series[0]?.bars ?? [];
        expect(bars[0]?.x).toBeGreaterThan(bars[2]?.x as number);
        for (const bar of bars) expect(bar.y).toBeCloseTo(PLOT.top);
        expect(bars[2]?.height).toBeCloseTo(PLOT.bottom - PLOT.top);
    });

    it("hovers where the marks are, and a brush drag gives ascending ranges", () => {
        const { model, engine, fake, send } = chart(
            { scale: "linear", reversed: true },
            { scale: "linear", reversed: true },
        );
        // the last point (10, 10) is at the plot's top left
        engine.run("hover-at", { x: PLOT.left + 1, y: PLOT.top + 1 });
        expect(engine.get("hover")?.target?.index).toBe(2);
        send("pointerdown", {
            clientX: 300,
            clientY: 100,
            shiftKey: true,
        });
        send("pointermove", { clientX: 600, clientY: 100 });
        fake.frame();
        send("pointerup", { clientX: 600, clientY: 100 });
        const [range] = model.get("brush")?.ranges ?? [];
        expect(range?.axisId).toBe("x");
        expect(range?.range[0]).toBeLessThan(range?.range[1] as number);
    });

    it("turns the keys with a reversed x axis: an arrow moves the way it points", () => {
        const usual = chart({ scale: "linear" }, { scale: "linear" });
        const next = (engine: typeof usual.engine) =>
            engine
                .get("keymap")
                .find((entry) => entry.action === "next" && !entry.shift)?.key;
        expect(next(usual.engine)).toBe("ArrowRight");
        const flipped = chart(
            { scale: "linear", reversed: true },
            { scale: "linear" },
        );
        expect(next(flipped.engine)).toBe("ArrowLeft");
        const both = chart(
            { scale: "linear", reversed: true },
            { scale: "linear" },
            "line",
            "rtl",
        );
        expect(next(both.engine)).toBe("ArrowRight");
        // and with axis.set, at once
        usual.model.run("axis.set", { axisId: "x", reversed: true });
        expect(next(usual.engine)).toBe("ArrowLeft");
    });

    it("is set and removed by axis.set, and loads from a document", () => {
        const { model, engine } = chart(
            { scale: "linear" },
            { scale: "linear" },
        );
        expect(model.run("axis.set", { axisId: "y", reversed: true }).ok).toBe(
            true,
        );
        expect(ends(engine).y).toEqual([PLOT.top, PLOT.bottom]);
        expect(model.run("axis.set", { axisId: "y", reversed: null }).ok).toBe(
            true,
        );
        expect(model.get("axis-by", { id: "y" })?.reversed).toBeUndefined();
        expect(ends(engine).y).toEqual([PLOT.bottom, PLOT.top]);
        expect(
            model.run("axis.set", { axisId: "y", reversed: "yes" } as never).ok,
        ).toBe(false);
    });
});
