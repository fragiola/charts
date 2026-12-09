// A painter component follows the engine of its root: when `Chart.Root` makes another engine
// (another document), the painter of the old one is destroyed and a new one is bound, with no
// `key` on the component. (`ChartWorkerCanvas`, whose canvas transfers once: worker.test.tsx.)
import { cleanup, render } from "@testing-library/react";
import type * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    type CanvasHost,
    ChartCanvas,
    ChartCrosshairCanvas,
    ChartMarksCanvas,
} from "../src/canvas.ts";
import { Chart } from "../src/index.ts";
import { ChartMarksWebgl, ChartWebgl, type WebglHost } from "../src/webgl.ts";
import { BARS, createData, fakeHost, LINES } from "./fixtures/chart.tsx";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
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
/** No WebGL in jsdom: the painters are made, and report that nothing is drawn. */
const webglHost: WebglHost = {
    ...canvasHost,
    context: () => null,
    observeContext: () => () => {},
    parseColor: () => [0, 0, 0, 255],
};

interface Painter {
    destroy(): void;
}

const PARTS: Record<
    string,
    (ref: (painter: Painter | null) => void) => React.ReactElement
> = {
    ChartCanvas: (ref) => <ChartCanvas host={canvasHost} painterRef={ref} />,
    ChartCrosshairCanvas: (ref) => (
        <ChartCrosshairCanvas host={canvasHost} painterRef={ref} />
    ),
    ChartMarksCanvas: (ref) => (
        <ChartMarksCanvas
            host={canvasHost}
            painterRef={ref}
            markStyle={() => null}
        />
    ),
    ChartWebgl: (ref) => <ChartWebgl host={webglHost} painterRef={ref} />,
    ChartMarksWebgl: (ref) => (
        <ChartMarksWebgl
            host={webglHost}
            painterRef={ref}
            markStyle={() => null}
        />
    ),
};

describe("a painter component follows its root's engine", () => {
    for (const [name, part] of Object.entries(PARTS)) {
        it(`${name}: a new document gives a new painter, and the old one is destroyed`, () => {
            vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
                new Proxy(
                    {},
                    {
                        get: () => () => ({ width: 0 }),
                        set: () => true,
                    },
                ) as unknown as CanvasRenderingContext2D,
            );
            const data = createData();
            const painters: Painter[] = [];
            const destroyed: Painter[] = [];
            const ref = (painter: Painter | null) => {
                if (!painter || painters.includes(painter)) return;
                painters.push(painter);
                const destroy = painter.destroy;
                painter.destroy = () => {
                    destroyed.push(painter);
                    destroy.call(painter);
                };
            };
            const chart = (document: typeof LINES) => (
                <Chart.Root document={document} data={data} host={fakeHost()}>
                    {part(ref)}
                </Chart.Root>
            );
            const { rerender, unmount } = render(chart(LINES));
            expect(painters.length).toBe(1);
            rerender(chart(BARS));
            expect(painters.length).toBe(2);
            expect(destroyed).toEqual([painters[0]]);
            unmount();
            expect(destroyed).toEqual(painters);
        });
    }
});
