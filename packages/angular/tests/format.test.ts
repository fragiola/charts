// The `/format` entry's parts in Angular (packages/react's format-entry test, packages/vue's format
// test): `[chartAxisTickLabels]` writes an axis' ticks with `Intl` in the app's locale, and
// `chartFormat` is the root's `format` the default parts write their values with.
import { signal } from "@angular/core";
import { describe, expect, it } from "vitest";
import { ChartAxisTickLabels, chartFormat } from "../src/format.ts";
import { createData, fakeHost, LINES } from "./fixtures/chart.ts";
import { hostOf } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

const labels = (element: Element) =>
    [...element.querySelectorAll('[data-charts-part="axis-tick-label"]')].map(
        (label) => label.textContent,
    );

describe("@fragiola/charts-angular/format", () => {
    it("[chartAxisTickLabels] writes the ticks with Intl, and follows its locale", async () => {
        const locale = signal("en-US");
        const { fixture, element } = await render(
            hostOf(
                `<div chartRoot [document]="document" [data]="data" [host]="host">
                    <svg chartPlot><svg:g chartAxis axisId="y"><svg:g chartAxisTickLabels [locale]="locale()" notation="standard" /></svg:g></svg>
                </div>`,
                {
                    document: LINES,
                    data: createData(),
                    host: fakeHost(),
                    locale,
                },
                [ChartAxisTickLabels],
            ),
        );
        const english = labels(element);
        expect(english.length).toBeGreaterThan(2);
        expect(english.every((text) => /^-?[\d,.]+$/.test(text ?? ""))).toBe(
            true,
        );
        // each tick with its mark, in the app's `g`
        const group = element.querySelector(
            '[data-charts-part="axis-tick-labels"]',
        );
        expect(
            group?.querySelectorAll('[data-charts-part="axis-tick-mark"]'),
        ).toHaveLength(english.length);
        // the same ticks in Arabic-Indic digits
        locale.set("ar-EG-u-nu-arab");
        await settle(fixture);
        const arabic = labels(element);
        expect(arabic).toHaveLength(english.length);
        expect(arabic.some((text) => /[٠-٩]/.test(text ?? ""))).toBe(true);
    });

    it("chartFormat is the root's format: the default ticks and tooltip values", async () => {
        const format = chartFormat({ locale: "en-US", timeZone: "UTC" });
        expect(Object.isFrozen(format)).toBe(true);
        const { fixture, component, element } = await render(
            hostOf(
                `<div chartRoot [document]="document" [data]="data" [host]="host" [format]="format" [chartRef]="capture">
                    <svg chartPlot><svg:g chartAxis axisId="x" /></svg>
                    <div chartTooltip></div>
                </div>`,
                {
                    document: LINES,
                    data: createData(),
                    host: fakeHost(),
                    format,
                },
            ),
        );
        // a time axis of a thousand seconds, written in UTC
        expect(labels(element).join(" ")).toMatch(/\d{1,2}:\d{2}/);
        component.chart?.engine.run("hover-at", { x: 500, y: 200 });
        await settle(fixture);
        expect(
            element
                .querySelector('[data-charts-part="tooltip-value"]')
                ?.textContent?.trim(),
        ).toMatch(/^-?\d/);
    });
});
