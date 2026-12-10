// Bubbles in the Angular parts, as packages/react's tests/bubbles.test.tsx checks them:
// `[chartPoint]` takes a sized scatter's radius from its datum, and `[chartFocusIndicator]`
// circles a focused bubble at its radius.
import { describe, expect, it } from "vitest";
import type { SeriesSpec } from "../src/index.ts";
import { fakeHost } from "./fixtures/chart.ts";
import { hostOf, part } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

const COUNTRIES = [
    { income: 1, life: 60, people: 400 },
    { income: 4, life: 70, people: 100 },
    { income: 9, life: 80, people: 0 },
];
const BUBBLES: readonly SeriesSpec[] = [
    { kind: "scatter", x: "income", y: "life", size: "people" },
];

const rows = async (content: string) => {
    const rendered = await render(
        hostOf(
            `<div chartRoot [rows]="records" [series]="series" [host]="host">${content}</div>`,
            { records: COUNTRIES, series: BUBBLES, host: fakeHost() },
        ),
    );
    await settle(rendered.fixture);
    return rendered;
};

const key = (element: Element, name: string) =>
    element.dispatchEvent(
        new KeyboardEvent("keydown", {
            key: name,
            bubbles: true,
            cancelable: true,
        }),
    );

describe("a bubble series' parts", () => {
    it("[chartPoint] draws each bubble at its own radius, none for a size of 0; the app's r wins", async () => {
        const { element } = await rows(
            `<svg chartPlot><svg:g chartSeries><ng-template chartSeriesTemplate><svg:circle *chartPoints="let point" [chartPoint]="point" /></ng-template></svg:g></svg>`,
        );
        expect(
            part(element, "point").map((point) => point.getAttribute("r")),
        ).toEqual(["24", "13"]);
        const own = await rows(
            `<svg chartPlot><svg:g chartSeries><ng-template chartSeriesTemplate><svg:circle *chartPoints="let point" [chartPoint]="point" [r]="point.r / 2" /></ng-template></svg:g></svg>`,
        );
        expect(
            part(own.element, "point").map((point) => point.getAttribute("r")),
        ).toEqual(["12", "6.5"]);
    });

    it("[chartFocusIndicator] circles a focused bubble at its radius", async () => {
        const { fixture, element } = await rows(
            `<svg chartPlot aria-label="Countries"><svg:circle chartFocusIndicator /></svg>`,
        );
        const plot = part(element, "plot")[0] as SVGSVGElement;
        plot.focus();
        await settle(fixture);
        key(plot, "ArrowRight");
        await settle(fixture);
        key(plot, "Enter");
        await settle(fixture);
        const ring = part(element, "focus-indicator")[0];
        expect(ring?.getAttribute("data-level")).toBe("point");
        expect(ring?.getAttribute("r")).toBe("24");
    });
});
