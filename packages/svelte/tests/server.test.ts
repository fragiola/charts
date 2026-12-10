// @vitest-environment node
// Server rendering in Svelte (packages/vue's tests/server.test.ts): with no DOM at all, a chart
// given a size renders its structure and nothing throws; without a size it renders its parts with
// nothing drawn, for the client to measure; the painter parts render their canvases and the data
// table its rows. An effect never runs on a server, so a model rendered there keeps no
// subscription.
import { render } from "svelte/server";
import { describe, expect, it, vi } from "vitest";
import { createChartModel, dataExtentOf } from "../src/index.js";
import AnnotationsChart from "./fixtures/annotations-chart.svelte";
import { createData, LINES } from "./fixtures/chart.js";
import ServerChart from "./fixtures/server-chart.svelte";

const SIZE = { width: 600, height: 300 };

describe("server rendering", () => {
    it("draws the annotations a root is given: it seeds its model with them", () => {
        const data = createData();
        const { body } = render(AnnotationsChart, {
            props: {
                scene: "bare",
                document: LINES,
                data,
                annotations: [
                    { id: "target", kind: "line", axisId: "y", value: 5 },
                    {
                        id: "band",
                        kind: "band",
                        ranges: [{ axisId: "y", range: [1, 2] }],
                    },
                ],
                initialSize: SIZE,
            },
        });
        expect(body.match(/data-charts-part="annotation"/g)).toHaveLength(2);
    });

    it("has no DOM here", () => {
        expect(typeof document).toBe("undefined");
    });

    it("renders the chart's structure at the given size, and nothing throws", () => {
        const warn = vi.spyOn(console, "warn");
        const { body } = render(ServerChart, { props: { initialSize: SIZE } });
        expect(body).toContain('data-charts-part="root"');
        expect(body).toContain('aria-label="Two lines"');
        const lines = [
            ...body.matchAll(/data-charts-part="line"[^>]* d="([^"]*)"/g),
        ];
        expect(lines).toHaveLength(2);
        expect(lines.every(([, d]) => (d ?? "").length > 0)).toBe(true);
        expect(
            [...body.matchAll(/data-charts-part="axis-tick"/g)].length,
        ).toBeGreaterThan(4);
        expect(body).toContain('width="540"');
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    it("without a size renders the parts with nothing drawn, for the client to measure", () => {
        const { body } = render(ServerChart, { props: {} });
        expect(body).toContain('data-charts-part="plot"');
        expect(body).not.toContain("NaN");
        expect(body).not.toContain('class=""');
        expect(body).toMatch(
            /data-charts-part="plot-clip-rect"[^>]* x="50" y="10" width="0" height="0"/,
        );
    });

    it("subscribes to nothing: a model shared by requests keeps no listener", () => {
        const data = createData();
        const base = createChartModel(LINES, { extentOf: dataExtentOf(data) });
        let live = 0;
        const model = {
            ...base,
            subscribe: (listener: Parameters<typeof base.subscribe>[0]) => {
                live++;
                const stop = base.subscribe(listener);
                return () => {
                    live--;
                    stop();
                };
            },
        };
        let dataLive = 0;
        const counted = {
            ...data,
            subscribe: (listener: Parameters<typeof data.subscribe>[0]) => {
                dataLive++;
                return data.subscribe(listener);
            },
        };
        const { body } = render(ServerChart, {
            props: { initialSize: SIZE, model, data: counted, painted: true },
        });
        expect(body).toContain('data-charts-part="line"');
        expect(live).toBe(0);
        expect(dataLive).toBe(0);
    });

    it("renders the painter parts' canvases and the data table, which a server cannot paint", () => {
        const warn = vi.spyOn(console, "warn");
        const { body } = render(ServerChart, {
            props: { initialSize: SIZE, painted: true },
        });
        expect([...body.matchAll(/<canvas/g)]).toHaveLength(3);
        expect(body).toContain('data-charts-part="crosshair-canvas"');
        // no view measured: the overscan's rows, with the real count
        expect(body).toContain('aria-rowcount="1001"');
        expect(
            [...body.matchAll(/data-charts-part="data-table-row"/g)].length,
        ).toBeGreaterThan(0);
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
