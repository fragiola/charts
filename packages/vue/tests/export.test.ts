// `useChartExport` (`/export`), as packages/react's export-entry test checks it: the exports bound
// to the root's element and the painters mounted in it now.
import type { ExportSvgOptions } from "@fragiola/charts/export";
import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, shallowRef } from "vue";
import { type CanvasHost, ChartCanvas } from "../src/canvas.ts";
import { type ChartExport, useChartExport } from "../src/export.ts";
import { Chart } from "../src/index.ts";
import { createData, fakeHost, LINES } from "./fixtures/chart.ts";

const exported = vi.hoisted(() => ({ svg: [] as unknown[][] }));
vi.mock("@fragiola/charts/export", async (original) => {
    const actual = await original<typeof import("@fragiola/charts/export")>();
    return {
        ...actual,
        exportSvg: (...args: unknown[]) => {
            exported.svg.push(args);
            return Promise.resolve("<svg/>");
        },
    };
});

afterEach(() => {
    vi.restoreAllMocks();
    exported.svg = [];
});

const canvasHost: CanvasHost = {
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    pixelRatio: () => 1,
    observePixelRatio: () => () => {},
    observeTheme: () => () => {},
    readStyle: () => ({ getPropertyValue: () => "" }),
};

describe("useChartExport", () => {
    it("binds the exports to the root and the painters mounted in it", async () => {
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
            () =>
                new Proxy(
                    {},
                    { get: () => () => {} },
                ) as CanvasRenderingContext2D,
        );
        let exports: ChartExport | undefined;
        const Buttons = defineComponent({
            setup() {
                exports = useChartExport();
                return () => null;
            },
        });
        const withCanvas = shallowRef(true);
        const data = createData();
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    { document: LINES, data, host: fakeHost() },
                    () => [
                        withCanvas.value
                            ? h(ChartCanvas, { host: canvasHost })
                            : null,
                        h(Chart.Plot),
                        h(Buttons),
                    ],
                ),
            { attachTo: document.body },
        );
        await exports?.svg({ background: "white" });
        const [element, options] = exported.svg[0] as [
            Element,
            ExportSvgOptions,
        ];
        expect(element).toBe(wrapper.find('[data-charts-part="root"]').element);
        expect(options.background).toBe("white");
        expect(options.painters?.map((entry) => entry.canvas)).toEqual([
            wrapper.find("canvas").element,
        ]);
        withCanvas.value = false;
        await nextTick();
        await exports?.svg();
        expect(
            (exported.svg[1] as [Element, ExportSvgOptions])[1].painters,
        ).toEqual([]);
        expect(exports?.csv().split("\r\n")[0]).toBe("x,a,b");
        wrapper.unmount();
    });
});
