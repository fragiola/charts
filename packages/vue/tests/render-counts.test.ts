// What a change renders again in Vue (packages/react's render-count tests): a hover renders the
// crosshair and the tooltip and none of the series, the axes or the legend; a zoom renders the
// series again.
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { type Component, defineComponent, h, nextTick } from "vue";
import { Chart, type ChartContextValue } from "../src/index.ts";
import { Capture, createData, fakeHost, LINES } from "./fixtures/chart.ts";

/**
 * A part in a component of its own (as a template's part is: Vue renders a child again only for
 * other props or a slot that is not stable), each render of its `#render` slot counted.
 */
function counted(
    counts: Record<string, number>,
    name: string,
    part: Component,
    props: Record<string, unknown> = {},
) {
    const tag = name === "tooltip" || name === "legend" ? "div" : "g";
    return defineComponent({
        setup: () => () =>
            h(part, props, {
                render: ({
                    props: own,
                }: {
                    props: Record<string, unknown>;
                }) => {
                    counts[name] = (counts[name] ?? 0) + 1;
                    return [h(tag, own)];
                },
            }),
    });
}

describe("render counts", () => {
    it("a pointer move renders the crosshair and the tooltip only; a zoom renders the series", async () => {
        const counts: Record<string, number> = {};
        const into = { current: null as ChartContextValue | null };
        const series = defineComponent({
            setup: () => () =>
                h(Chart.Series, null, {
                    default: () => [
                        h(Chart.Line, null, {
                            render: ({
                                props,
                            }: {
                                props: Record<string, unknown>;
                            }) => {
                                counts.line = (counts.line ?? 0) + 1;
                                return [h("path", props)];
                            },
                        }),
                    ],
                }),
        });
        const axis = counted(counts, "axis", Chart.Axis, { axisId: "x" });
        const crosshair = counted(counts, "crosshair", Chart.Crosshair);
        const tooltip = counted(counts, "tooltip", Chart.Tooltip);
        const legend = counted(counts, "legend", Chart.Legend);
        mount(
            () =>
                h(
                    Chart.Root,
                    { document: LINES, data: createData(), host: fakeHost() },
                    () => [
                        h(Chart.Plot, null, () => [
                            h(series),
                            h(axis),
                            h(crosshair),
                        ]),
                        h(tooltip),
                        h(legend),
                        h(Capture, { into }),
                    ],
                ),
            { attachTo: document.body },
        );
        await nextTick();
        const settled = { ...counts };
        into.current?.engine.run("hover-at", { x: 500, y: 190 });
        await nextTick();
        into.current?.engine.run("hover-at", { x: 520, y: 190 });
        await nextTick();
        expect(counts.crosshair ?? 0).toBeGreaterThan(settled.crosshair ?? 0);
        expect(counts.tooltip ?? 0).toBeGreaterThan(settled.tooltip ?? 0);
        expect(counts.line).toBe(settled.line);
        expect(counts.axis).toBe(settled.axis);
        expect(counts.legend).toBe(settled.legend);
        into.current?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 500_000],
        });
        await nextTick();
        expect(counts.line).toBe((settled.line ?? 0) + 2);
        expect(counts.axis).toBe((settled.axis ?? 0) + 1);
        expect(counts.legend).toBe(settled.legend);
    });
});
