// The `/format` entry's parts in Svelte (packages/react's format-entry test and its uses,
// packages/vue's tests/format.test.ts): `ChartAxisTickLabels` writes an axis' ticks with `Intl` in
// the app's locale, and `chartFormat` is the root's `format` the default parts write their values
// with.
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import { chartFormat } from "../src/format.js";
import type { ChartContextValue } from "../src/index.js";
import FormatChart from "./fixtures/format-chart.svelte";

const labels = (element: Element) =>
    [...element.querySelectorAll('[data-charts-part="axis-tick-label"]')].map(
        (label) => label.textContent,
    );

describe("@fragiola/charts-svelte/format", () => {
    it("ChartAxisTickLabels writes the ticks with Intl, and follows its locale", async () => {
        const { container, rerender } = render(FormatChart, {
            labels: true,
            locale: "en-US",
            notation: "standard",
        });
        await tick();
        const english = labels(container);
        expect(english.length).toBeGreaterThan(2);
        expect(english.every((text) => /^-?[\d,.]+$/.test(text ?? ""))).toBe(
            true,
        );
        // the same ticks in Arabic-Indic digits
        await rerender({ locale: "ar-EG-u-nu-arab" });
        const arabic = labels(container);
        expect(arabic).toHaveLength(english.length);
        expect(arabic.some((text) => /[٠-٩]/.test(text ?? ""))).toBe(true);
    });

    it("chartFormat is the root's format: the default ticks and tooltip values", async () => {
        let chart: ChartContextValue | undefined;
        const format = chartFormat({ locale: "en-US", timeZone: "UTC" });
        expect(Object.isFrozen(format)).toBe(true);
        const { container } = render(FormatChart, {
            format,
            capture: (value: ChartContextValue) => {
                chart = value;
            },
        });
        await tick();
        // a time axis of a thousand seconds, written in UTC
        expect(labels(container).join(" ")).toMatch(/\d{1,2}:\d{2}/);
        chart?.engine.run("hover-at", { x: 500, y: 200 });
        await tick();
        expect(
            container.querySelector('[data-charts-part="tooltip-value"]')
                ?.textContent,
        ).toMatch(/^-?\d/);
    });
});
