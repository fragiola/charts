// The `/format` entry's parts in Vue (packages/react's format-entry test and its uses):
// `ChartAxisTickLabels` writes an axis' ticks with `Intl` in the app's locale, and `chartFormat`
// is the root's `format` the default parts write their values with.
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h, nextTick, shallowRef } from "vue";
import { ChartAxisTickLabels, chartFormat } from "../src/format.ts";
import { Chart, type ChartContextValue } from "../src/index.ts";
import { Capture, createData, fakeHost, LINES } from "./fixtures/chart.ts";

const labels = (element: Element) =>
    [...element.querySelectorAll('[data-charts-part="axis-tick-label"]')].map(
        (label) => label.textContent,
    );

describe("@fragiola/charts-vue/format", () => {
    it("ChartAxisTickLabels writes the ticks with Intl, and follows its locale", async () => {
        const locale = shallowRef("en-US");
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    { document: LINES, data: createData(), host: fakeHost() },
                    () => [
                        h(Chart.Plot, null, () => [
                            h(Chart.Axis, { axisId: "y" }, () => [
                                h(ChartAxisTickLabels, {
                                    locale: locale.value,
                                    notation: "standard",
                                }),
                            ]),
                        ]),
                    ],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const english = labels(wrapper.element);
        expect(english.length).toBeGreaterThan(2);
        expect(english.every((text) => /^-?[\d,.]+$/.test(text ?? ""))).toBe(
            true,
        );
        // the same ticks in Arabic-Indic digits
        locale.value = "ar-EG-u-nu-arab";
        await nextTick();
        const arabic = labels(wrapper.element);
        expect(arabic).toHaveLength(english.length);
        expect(arabic.some((text) => /[\u0660-\u0669]/.test(text ?? ""))).toBe(
            true,
        );
    });

    it("chartFormat is the root's format: the default ticks and tooltip values", async () => {
        const into = { current: null as ChartContextValue | null };
        const format = chartFormat({ locale: "en-US", timeZone: "UTC" });
        expect(Object.isFrozen(format)).toBe(true);
        const wrapper = mount(
            () =>
                h(
                    Chart.Root,
                    {
                        document: LINES,
                        data: createData(),
                        host: fakeHost(),
                        format,
                    },
                    () => [
                        h(Chart.Plot, null, () => [
                            h(Chart.Axis, { axisId: "x" }),
                        ]),
                        h(Chart.Tooltip),
                        h(Capture, { into }),
                    ],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        // a time axis of a thousand seconds, written in UTC
        expect(labels(wrapper.element).join(" ")).toMatch(/\d{1,2}:\d{2}/);
        into.current?.engine.run("hover-at", { x: 500, y: 200 });
        await nextTick();
        expect(
            wrapper.find('[data-charts-part="tooltip-value"]').text(),
        ).toMatch(/^-?\d/);
    });
});
