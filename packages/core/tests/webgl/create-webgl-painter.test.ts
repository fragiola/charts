import { describe, expect, it } from "vitest";
import { createChartData } from "../../src/data/create-chart-data.ts";
import { dataExtentOf } from "../../src/data/data-extent-of.ts";
import { createChartEngine } from "../../src/engine/chart-engine.ts";
import { createChartModel } from "../../src/model/create-chart-model.ts";
import { createWebglPainter } from "../../src/webgl/create-webgl-painter.ts";
import { encodeValues, splitValue } from "../../src/webgl/webgl-programs.ts";
import { fakeGl, fakeWebglCanvas, fakeWebglHost } from "../fixtures/fake-gl.ts";
import { createFakeHost, fakeElement } from "../fixtures/fake-host.ts";

const T0 = Date.UTC(2025, 0, 1);

/** A time-axis line `l` (1000 points a minute apart) and a scatter `s` (500 points). */
function setup(
    options: {
        webgl?: boolean;
        style?: Record<string, string>;
        scheme?: "light" | "dark";
    } = {},
) {
    const data = createChartData();
    const model = createChartModel(
        {
            version: 1,
            axes: [
                { id: "x", dimension: "x", scale: "time" },
                { id: "y", dimension: "y", scale: "linear" },
            ],
            series: [
                { id: "l", kind: "line", xAxisId: "x", yAxisId: "y" },
                { id: "s", kind: "scatter", xAxisId: "x", yAxisId: "y" },
            ],
        },
        { extentOf: dataExtentOf(data) },
    );
    const x = new Float64Array(1000).map((_, i) => T0 + i * 60_000);
    data.set("l", { x, y: new Float64Array(1000).map((_, i) => Math.sin(i)) });
    data.set(
        "s",
        {
            x: x.slice(0, 500),
            y: new Float64Array(500).map((_, i) => Math.cos(i)),
        },
        { sorted: false },
    );
    const fake = createFakeHost();
    const engine = createChartEngine({ model, data, host: fake.host });
    engine.adapter.setLayout({
        insets: { top: 10, bottom: 30, start: 50, end: 10 },
    });
    engine.adapter.attach(fakeElement());
    const gl = fakeGl();
    const host = fakeWebglHost(
        {
            "--charts-series-l-color": "red",
            "--charts-series-s-color": "blue",
            "--charts-line-width": "2",
            "--charts-point-size": "3",
            "--charts-unselected-opacity": "0.25",
            ...options.style,
        },
        options.webgl === false ? null : gl.gl,
    );
    const canvas = fakeWebglCanvas();
    const scheme = options.scheme;
    const painter = createWebglPainter({
        engine,
        model,
        canvas,
        host: scheme ? { ...host.host, colorScheme: () => scheme } : host.host,
    });
    return { data, model, engine, gl, host, canvas, painter };
}

describe("the WebGL painter", () => {
    it("uploads each series once and draws points and line segments", () => {
        const { gl, canvas, painter } = setup();
        expect(canvas.width).toBe(1000);
        expect(canvas.height).toBe(400);
        expect(gl.named("bufferData")).toHaveLength(2);
        expect(painter.get("paint-stats").uploads).toBe(2);
        // the line: one capsule per segment (a fan: 4 steps of arc at each end of a line a
        // device pixel in radius); the scatter: one point each
        expect(gl.named("drawArraysInstanced")[0]?.args).toEqual([
            gl.gl.TRIANGLE_FAN,
            0,
            10,
            999,
        ]);
        expect(gl.named("drawArrays")[0]?.args.slice(1)).toEqual([0, 500]);
        // clipped to the plot (device pixels from the bottom)
        expect(gl.named("scissor")[0]?.args).toEqual([50, 30, 940, 360]);
        expect(gl.uniform("u_halfWidth")).toEqual([1]);
        expect(gl.uniform("u_size")).toEqual([3]);
        expect(gl.uniform("u_color")).toEqual([0, 0, 1, 1]);
        // the default shape is a square: the whole sprite
        expect(gl.uniform("u_shape")).toEqual([0]);
    });

    it("draws a point's shape from its token, as the sprite's own test, and a line's dash", () => {
        const shaped = (shape: string) =>
            setup({
                style: {
                    "--charts-series-2-point-shape": shape,
                    "--charts-series-1-dash": "6 3",
                },
            }).gl.uniform("u_shape");
        expect(shaped("circle")).toEqual([1]);
        expect(shaped("diamond")).toEqual([2]);
        expect(shaped("triangle")).toEqual([3]);
        expect(shaped("cross")).toEqual([4]);
        // the dash: the view's points traced as the canvas strokes them, the dash list in the
        // uniforms (an odd list repeated, as a canvas does)
        const { gl, painter, engine } = setup({
            style: { "--charts-series-1-dash": "6 3 1" },
        });
        const line = engine.get("view").series[0];
        expect(gl.named("drawArraysInstanced")[0]?.args[3]).toBe(
            (line?.length ?? 0) - 1,
        );
        expect(gl.uniform("u_dashCount")).toEqual([6]);
        expect(
            Array.from((gl.uniform("u_dash") as [Float32Array])[0]).slice(0, 7),
        ).toEqual([6, 3, 1, 6, 3, 1, 0]);
        expect(gl.uniform("u_dashPeriod")).toEqual([20]);
        expect(painter.get("unsupported")).toEqual([]);
        // a list longer than the programs take: drawn solid, and said
        const long = setup({
            style: {
                "--charts-series-1-dash": Array.from(
                    { length: 9 },
                    () => "2",
                ).join(" "),
            },
        });
        expect(long.gl.uniform("u_dashCount")).toEqual([0]);
        expect(long.painter.get("unsupported")).toEqual([
            { seriesId: "l", reason: "dash", drawn: true },
        ]);
        expect(setup().painter.get("unsupported")).toEqual([]);
    });

    it("draws a light-dark() colour by the canvas' scheme, and lists a colour it cannot parse, never drawing it", () => {
        const colors = (gl: ReturnType<typeof fakeGl>) =>
            gl
                .named("uniform4f")
                .filter(
                    (call) =>
                        (call.args[0] as { uniform?: string }).uniform ===
                        "u_color",
                )
                .map((call) => call.args.slice(1));
        const style = { "--charts-series-l-color": "light-dark(red, green)" };
        const light = setup({ style, scheme: "light" });
        expect(colors(light.gl)[0]).toEqual([1, 0, 0, 1]);
        const dark = setup({ style, scheme: "dark" });
        expect(colors(dark.gl)[0]).toEqual([0, 128 / 255, 0, 1]);
        expect(dark.painter.get("unsupported")).toEqual([]);
        // a colour the page does not parse: left out, and said
        const bogus = setup({
            style: { "--charts-series-l-color": "not-a-colour" },
        });
        expect(bogus.gl.named("drawArraysInstanced")).toHaveLength(0);
        expect(colors(bogus.gl)).toEqual([[0, 0, 1, 1]]);
        expect(bogus.painter.get("unsupported")).toEqual([
            { seriesId: "l", reason: "color", drawn: false },
        ]);
    });

    it("zooms by uniforms only: no upload, the axis' line in the uniforms", () => {
        const { gl, model, engine, painter } = setup();
        gl.clear();
        model.run(
            "viewport.zoom",
            { axisId: "x", domain: [T0 + 100 * 60_000, T0 + 200 * 60_000] },
            { transient: true },
        );
        expect(gl.named("bufferData")).toHaveLength(0);
        expect(painter.get("paint-stats").paints).toBe(2);
        const axis = engine.get("view").axisBy.x;
        if (!axis || axis.scale.kind === "band") throw new Error("no x axis");
        const scale = gl.uniform("u_scale") as number[];
        expect(scale[0]).toBeCloseTo(940 / (100 * 60_000), 12);
        // the domain's start less the series' origin (its first x), split in two floats
        const [hi, lo] = gl.uniform("u_startHi") as number[];
        const [loX] = gl.uniform("u_startLo") as number[];
        expect((hi as number) + (loX as number)).toBe(100 * 60_000);
        expect(lo).toBeDefined();
        expect((gl.uniform("u_offset") as number[])[0]).toBeCloseTo(50, 9);
    });

    it("uploads again only the series whose data was replaced", () => {
        const { gl, data } = setup();
        gl.clear();
        data.set("l", {
            x: new Float64Array([T0, T0 + 1]),
            y: new Float64Array([1, 2]),
        });
        expect(gl.named("bufferData")).toHaveLength(1);
        expect(gl.named("deleteBuffer")).toHaveLength(1);
    });

    it("uploads again a series set again over the same arrays (changed in place)", () => {
        const { gl, data } = setup();
        const stored = data.get("l");
        if (!stored) throw new Error("no series");
        gl.clear();
        stored.y[0] = 5;
        data.set("l", { x: stored.x, y: stored.y });
        expect(gl.named("bufferData")).toHaveLength(1);
    });

    it("releases its buffers, programs and shaders on destroy", () => {
        const { gl, painter } = setup();
        // the shaders go with their program once linked
        expect(gl.named("deleteShader")).toHaveLength(8);
        gl.clear();
        painter.destroy();
        expect(gl.named("deleteBuffer")).toHaveLength(2);
        // a vertex array per program that drew (points, segments), and every program
        expect(gl.named("deleteVertexArray")).toHaveLength(2);
        expect(gl.named("deleteProgram")).toHaveLength(4);
    });

    it("repaints from the tokens after a theme switch, on the next frame", () => {
        const { gl, host, painter } = setup();
        gl.clear();
        host.changeTheme({ "--charts-series-s-color": "green" });
        expect(gl.named("drawArrays")).toHaveLength(0);
        host.frame();
        expect(painter.get("paint-stats").tokenReads).toBe(2);
        expect(gl.uniform("u_color")).toEqual([0, 128 / 255, 0, 1]);
    });

    it("restores a lost context: new programs, values uploaded again, repainted", () => {
        const { gl, host, painter } = setup();
        host.loseContext();
        gl.clear();
        host.restoreContext();
        expect(painter.get("paint-stats").contextLosses).toBe(1);
        expect(gl.named("linkProgram")).toHaveLength(4);
        expect(gl.named("bufferData")).toHaveLength(2);
        expect(gl.named("bufferSubData")).toHaveLength(2);
        expect(gl.named("drawArrays")).toHaveLength(1);
        expect(gl.named("drawArraysInstanced")).toHaveLength(1);
        expect(painter.get("paint-stats").points).toBe(1500);
    });

    it("fades the series with no selected point, and draws nothing without WebGL2", () => {
        const { gl, model } = setup();
        gl.clear();
        model.run("selection.set", { points: [{ seriesId: "l", index: 3 }] });
        expect(gl.uniform("u_color")).toEqual([0, 0, 1, 0.25]);
        const none = setup({ webgl: false });
        expect(none.painter.get("paint-stats").supported).toBe(false);
        expect(none.painter.get("paint-stats").paints).toBe(0);
    });
});

describe("encodeValues", () => {
    it("keeps a time axis' float64 precision in two float32 parts", () => {
        const x = new Float64Array([T0 + 123_456_789.25, T0 + 60_000]);
        const y = new Float64Array([1e-3, Number.NaN]);
        const out = encodeValues(x, y, 2, T0, 0);
        expect((out[0] as number) + (out[2] as number)).toBe(123_456_789.25);
        expect((out[4] as number) + (out[6] as number)).toBe(60_000);
        expect(Number.isNaN(out[5] as number)).toBe(true);
        const [hi, lo] = splitValue(123_456_789.25);
        expect(hi + lo).toBe(123_456_789.25);
    });
});

describe("a time axis in 2026 zoomed to seconds", () => {
    it("places every point within a hundredth of a pixel, in the shader's own float32 arithmetic", () => {
        const data = createChartData();
        const model = createChartModel(
            {
                version: 1,
                axes: [
                    { id: "x", dimension: "x", scale: "time", timeZone: "UTC" },
                    { id: "y", dimension: "y", scale: "linear" },
                ],
                series: [{ id: "l", kind: "line", xAxisId: "x", yAxisId: "y" }],
            },
            { extentOf: dataExtentOf(data) },
        );
        // two years a day apart, then a quarter of a second apart at the end of 2026
        const days = Array.from(
            { length: 700 },
            (_, i) => Date.UTC(2025, 0, 1) + i * 86_400_000,
        );
        const dense = Date.UTC(2026, 11, 9, 12);
        const x = Float64Array.from([
            ...days,
            ...Array.from({ length: 200 }, (_, i) => dense + i * 250),
        ]);
        data.set("l", { x, y: x.map((_, i) => i % 9) });
        const fake = createFakeHost();
        const engine = createChartEngine({ model, data, host: fake.host });
        engine.adapter.attach(fakeElement());
        const gl = fakeGl();
        const host = fakeWebglHost({ "--charts-color": "red" }, gl.gl);
        createWebglPainter({
            engine,
            model,
            canvas: fakeWebglCanvas(),
            host: host.host,
        });
        const values = Float32Array.from(
            gl.named("bufferSubData")[0]?.args[2] as Float32Array,
        );
        model.run("viewport.zoom", {
            axisId: "x",
            domain: [dense + 10_000, dense + 20_000],
        });
        const [startHi] = gl.uniform("u_startHi") as number[];
        const [startLo] = gl.uniform("u_startLo") as number[];
        const [scale] = gl.uniform("u_scale") as number[];
        const [offset] = gl.uniform("u_offset") as number[];
        const f = Math.fround;
        const { transform } = engine.get("view").series[0] ?? {};
        if (!transform) throw new Error("no series");
        let worst = 0;
        for (let i = 740; i < 780; i++) {
            const hi = values[i * 4] as number;
            const lo = values[i * 4 + 2] as number;
            const css = f(
                f(offset as number) +
                    f(
                        f(
                            f(hi - f(startHi as number)) +
                                f(lo - f(startLo as number)),
                        ) * f(scale as number),
                    ),
            );
            worst = Math.max(
                worst,
                Math.abs(css - transform.x.map(x[i] as number)),
            );
        }
        expect(worst).toBeLessThan(0.01);
        // one float alone would be off by whole pixels: 2 years of milliseconds in 24 bits
        expect(f(x[750] as number) - (x[750] as number)).not.toBe(0);
    });
});

describe("the WebGL painter's snapshot", () => {
    it("draws again and reads the canvas in the same call (no preserved drawing buffer)", async () => {
        const { gl, host, canvas, painter } = setup();
        const bitmap = { width: 1, height: 1 } as ImageBitmap;
        const order: string[] = [];
        // the painter was made with this host object: the copy is added to it
        Object.assign(host.host, {
            createImageBitmap: (source: unknown) => {
                order.push(`read:${source === canvas}`);
                return Promise.resolve(bitmap);
            },
        });
        const draws = gl.named("drawArrays").length;
        const answer = painter.snapshot();
        expect(gl.named("drawArrays").length).toBeGreaterThan(draws);
        expect(order).toEqual(["read:true"]);
        await expect(answer).resolves.toBe(bitmap);
    });
});
