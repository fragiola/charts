// `injectChartExport` (`/export`), as packages/react's export-entry test checks `useChartExport`:
// the exports bound to the root's element and the painters mounted in it now.
import { Directive, signal } from "@angular/core";
import { By } from "@angular/platform-browser";
import type { ExportSvgOptions } from "@fragiola/charts/export";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type CanvasHost, ChartCanvas } from "../src/canvas.ts";
import { type ChartExport, injectChartExport } from "../src/export.ts";
import { createData, fakeHost, LINES } from "./fixtures/chart.ts";
import { hostOf } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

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

@Directive({ selector: "[appExport]" })
class AppExport {
    readonly exports: ChartExport = injectChartExport();
}

describe("injectChartExport", () => {
    it("binds the exports to the root and the painters mounted in it", async () => {
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
            () =>
                new Proxy(
                    {},
                    { get: () => () => {} },
                ) as CanvasRenderingContext2D,
        );
        const withCanvas = signal(true);
        const rendered = await render(
            hostOf(
                `<div chartRoot [document]="doc" [data]="data" [host]="host">
                    @if (withCanvas()) {<canvas chartCanvas [host]="canvasHost"></canvas>}
                    <svg chartPlot></svg><i appExport></i>
                </div>`,
                {
                    doc: LINES,
                    data: createData(),
                    host: fakeHost(),
                    canvasHost,
                    withCanvas,
                },
                [ChartCanvas, AppExport],
            ),
        );
        const [probe] = rendered.fixture.debugElement.queryAllNodes(
            By.directive(AppExport),
        );
        const exports = probe?.injector.get(AppExport).exports;
        await exports?.svg({ background: "white" });
        const [element, options] = exported.svg[0] as [
            Element,
            ExportSvgOptions,
        ];
        expect(element).toBe(
            rendered.element.querySelector('[data-charts-part="root"]'),
        );
        expect(options.background).toBe("white");
        expect(options.painters?.map((entry) => entry.canvas)).toEqual([
            rendered.element.querySelector("canvas"),
        ]);
        withCanvas.set(false);
        await settle(rendered.fixture);
        await exports?.svg();
        expect(
            (exported.svg[1] as [Element, ExportSvgOptions])[1].painters,
        ).toEqual([]);
        expect(exports?.csv().split("\r\n")[0]).toBe("x,a,b");
    });
});
