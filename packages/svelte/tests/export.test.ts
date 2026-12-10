// `useChartExport` (`/export`), as packages/react's export-entry test checks it: the exports bound
// to the root's element and the painters mounted in it now.
import type { ExportSvgOptions } from "@fragiola/charts/export";
import { render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CanvasHost } from "../src/canvas.js";
import type { ChartExport } from "../src/export.js";
import { createData, LINES } from "./fixtures/chart.js";
import ExportChart from "./fixtures/export-chart.svelte";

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
        const { container, rerender, unmount } = render(ExportChart, {
            document: LINES,
            data: createData(),
            canvasHost,
            onexport: (value: ChartExport) => {
                exports = value;
            },
        });
        await exports?.svg({ background: "white" });
        const [element, options] = exported.svg[0] as [
            Element,
            ExportSvgOptions,
        ];
        expect(element).toBe(
            container.querySelector('[data-charts-part="root"]'),
        );
        expect(options.background).toBe("white");
        expect(options.painters?.map((entry) => entry.canvas)).toEqual([
            container.querySelector("canvas"),
        ]);
        await rerender({ withCanvas: false });
        await exports?.svg();
        expect(
            (exported.svg[1] as [Element, ExportSvgOptions])[1].painters,
        ).toEqual([]);
        expect(exports?.csv().split("\r\n")[0]).toBe("x,a,b");
        unmount();
    });
});
