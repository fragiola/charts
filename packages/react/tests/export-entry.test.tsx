// The adapter's export entry: opt-in like the core's (nothing the main entry or another opt-in
// entry reaches imports it), the core's entry whole with `useChartExport`, and the hook binds the
// exports to its root and the painters mounted in it now.
import { readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import * as core from "@fragiola/charts/export";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type CanvasHost, ChartCanvas } from "../src/canvas.ts";
import * as adapter from "../src/export.ts";
import { type ChartExport, useChartExport } from "../src/export.ts";
import { Chart } from "../src/index.ts";
import { createData, fakeHost, LINES } from "./fixtures/chart.tsx";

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
    cleanup();
    vi.restoreAllMocks();
    exported.svg = [];
});

const src = join(import.meta.dirname, "..", "src");

function reached(entry: string): Map<string, string> {
    const seen = new Map<string, string>();
    const visit = (file: string) => {
        if (seen.has(file)) return;
        const source = readFileSync(file, "utf8");
        seen.set(file, source);
        for (const match of source.matchAll(
            /(?:from|import)\s*\(?\s*"(\.{1,2}\/[^"]+)"/g,
        )) {
            visit(normalize(join(dirname(file), match[1] as string)));
        }
    };
    visit(entry);
    return seen;
}

const canvasHost: CanvasHost = {
    requestFrame: () => 1,
    cancelFrame: () => {},
    now: () => 0,
    pixelRatio: () => 1,
    observePixelRatio: () => () => {},
    observeTheme: () => () => {},
    readStyle: () => ({ getPropertyValue: () => "" }),
};

function Buttons(props: { into: { current: ChartExport | null } }) {
    props.into.current = useChartExport();
    return null;
}

function App(props: {
    canvas: boolean;
    into: { current: ChartExport | null };
}) {
    return (
        <Chart.Root document={LINES} data={createData()} host={fakeHost()}>
            {props.canvas ? <ChartCanvas host={canvasHost} /> : null}
            <Chart.Plot />
            <Buttons into={props.into} />
        </Chart.Root>
    );
}

describe("the adapter's export entry", () => {
    it("is reached from neither the main entry nor another opt-in entry", () => {
        for (const entry of [
            "index.ts",
            "canvas.ts",
            "webgl.ts",
            "worker.ts",
            "format.ts",
        ]) {
            const files = reached(join(src, entry));
            expect(
                [...files.keys()].filter(
                    (file) =>
                        file.endsWith("/src/export.ts") ||
                        file.includes("/src/export/"),
                ),
            ).toEqual([]);
            expect(
                [...files.entries()]
                    .filter(([, source]) =>
                        source.includes('"@fragiola/charts/export"'),
                    )
                    .map(([file]) => file),
            ).toEqual([]);
        }
    });

    it("is the core's export entry, and the hook that binds it", () => {
        expect(Object.keys(adapter).sort()).toEqual(
            [...Object.keys(core), "useChartExport"].sort(),
        );
        expect(adapter.exportCsv).toBe(core.exportCsv);
    });

    it("binds the exports to the root and the painters mounted in it", async () => {
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
            () =>
                new Proxy(
                    {},
                    { get: () => () => {} },
                ) as CanvasRenderingContext2D,
        );
        const into = { current: null as ChartExport | null };
        const { container, rerender } = render(<App canvas into={into} />);
        await act(async () => {
            await into.current?.svg({ background: "white" });
        });
        const root = container.querySelector('[data-charts-part="root"]');
        const canvas = container.querySelector("canvas");
        const [element, options] = exported.svg[0] as [
            Element,
            core.ExportSvgOptions,
        ];
        expect(element).toBe(root);
        expect(options.background).toBe("white");
        expect(options.painters?.map((entry) => entry.canvas)).toEqual([
            canvas,
        ]);
        expect(typeof options.painters?.[0]?.painter.snapshot).toBe("function");
        // unmounted, the painter leaves the list
        rerender(<App canvas={false} into={into} />);
        await act(async () => {
            await into.current?.svg();
        });
        expect(
            (exported.svg[1] as [Element, core.ExportSvgOptions])[1].painters,
        ).toEqual([]);
        // the CSV reads the root's model and data
        expect(into.current?.csv().split("\r\n")[0]).toBe("x,a,b");
    });
});
