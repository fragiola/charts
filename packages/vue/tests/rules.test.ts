// The rule kind in the Vue parts, as packages/react's tests/rules.test.tsx checks them:
// `Chart.Rules` and `Chart.Rule` (a `path` per point from its base end to its value end, caps from
// a prop), `Chart.Points end` for a dumbbell's other head, and a rule series' default structure.
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h, nextTick, type VNodeChild } from "vue";
import {
    Chart,
    type ChartContextValue,
    type ChartRuleDatum,
    type ChartRuleState,
    type SeriesSpec,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.ts";

type Into = { current: ChartContextValue | null };
const HOST = fakeHost();

const SCORES = [
    { team: "a", before: 20, after: 30 },
    { team: "b", before: 15, after: 10 },
    { team: "c", before: 5, after: 25 },
];
// a dumbbell: from `before` (its base) to `after`, one per team on y
const DUMBBELL: readonly SeriesSpec[] = [
    { kind: "rule", x: "after", y: "team", base: "before" },
];
// a lollipop: from zero to `after`, one per team on x
const LOLLIPOP: readonly SeriesSpec[] = [
    { kind: "rule", x: "team", y: "after" },
];

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

/** A chart of `series` over SCORES, `draw` called per series (none: the default structure). */
async function chart(
    series: readonly SeriesSpec[],
    draw?: () => VNodeChild,
    into?: Into,
) {
    const wrapper = mount(
        () =>
            h(Chart.Root, { rows: SCORES, series, host: HOST }, () => [
                h(Chart.Plot, null, () => [
                    draw
                        ? h(Chart.Series, null, { default: () => [draw()] })
                        : h(Chart.Series),
                ]),
                ...(into ? [h(Capture, { into })] : []),
            ]),
        { attachTo: document.body },
    );
    await nextTick();
    return wrapper;
}

describe("Chart.Rules and Chart.Rule", () => {
    it("draw a path per rule, marked and unstyled, with the series' data attributes", async () => {
        const wrapper = await chart(DUMBBELL, () => h(Chart.Rules));
        const rules = part(wrapper.element, "rule");
        expect(rules).toHaveLength(3);
        expect(
            rules.map((rule) => [
                rule.tagName,
                rule.getAttribute("data-series-id"),
                rule.getAttribute("data-series-index"),
                rule.getAttribute("data-index"),
                rule.getAttribute("data-orientation"),
                rule.getAttribute("fill"),
            ]),
        ).toEqual([
            ["path", "after", "1", "0", "horizontal", "none"],
            ["path", "after", "1", "1", "horizontal", "none"],
            ["path", "after", "1", "2", "horizontal", "none"],
        ]);
        // one segment each, no cap
        for (const rule of rules) {
            expect(rule.getAttribute("d")).toMatch(/^M[\d.,-]+L[\d.,-]+$/);
        }
        // unstyled: no class anywhere, and no style on a rule
        expect(wrapper.element.querySelectorAll("[class]")).toHaveLength(0);
        expect(rules.filter((rule) => rule.hasAttribute("style"))).toEqual([]);
        expect(wrapper.element.textContent).toBe("");
        expect(
            [...wrapper.element.querySelectorAll("*")].filter(
                (element) => !element.hasAttribute("data-charts-part"),
            ),
        ).toEqual([]);
        wrapper.unmount();
    });

    it("draws caps across each end from its cap prop, and gives its point in the state", async () => {
        const states: ChartRuleState[] = [];
        const wrapper = await chart(DUMBBELL, () =>
            h(Chart.Rules, null, {
                default: ({ rule }: { rule: ChartRuleDatum }) =>
                    h(
                        Chart.Rule,
                        { key: rule.index, rule, cap: 6 },
                        {
                            render: ({
                                props,
                                state,
                            }: {
                                props: Record<string, unknown>;
                                state: ChartRuleState;
                            }) => {
                                states.push(state);
                                return [h("path", props)];
                            },
                        },
                    ),
            }),
        );
        const [first] = part(wrapper.element, "rule");
        // the segment, then a cap across its base end and one across its value end
        expect(first?.getAttribute("d")?.match(/M/g)).toHaveLength(3);
        expect(
            states.filter((state) => state.rule.index === 0).at(-1),
        ).toMatchObject({
            seriesId: "after",
            seriesIndex: 1,
            orientation: "horizontal",
            fields: { base: 20 },
            selected: false,
            hovered: false,
            rule: { index: 0, x: 30, base: 20 },
        });
        wrapper.unmount();
        // `Chart.Rules cap` caps the default rules
        const capped = await chart(DUMBBELL, () => h(Chart.Rules, { cap: 4 }));
        expect(
            part(capped.element, "rule")[0]?.getAttribute("d")?.match(/M/g),
        ).toHaveLength(3);
        capped.unmount();
    });

    it("marks the hovered rule, at its point", async () => {
        const into: Into = { current: null };
        const wrapper = await chart(LOLLIPOP, () => h(Chart.Rules), into);
        const view = into.current?.engine.get("view").series[0];
        if (!view) throw new Error("no series");
        into.current?.engine.run("hover-at", {
            x: view.points[2] as number,
            y: view.points[3] as number,
        });
        await nextTick();
        expect(
            part(wrapper.element, "rule").map((rule) =>
                rule.hasAttribute("data-hovered"),
            ),
        ).toEqual([false, true, false]);
        wrapper.unmount();
    });
});

describe("a rule series' points", () => {
    it("the default structure draws its rules, then a point at each value end", async () => {
        const wrapper = await chart(LOLLIPOP);
        const [series] = part(wrapper.element, "series");
        expect(
            [...(series?.children ?? [])].map((child) =>
                child.getAttribute("data-charts-part"),
            ),
        ).toEqual(["rule", "rule", "rule", "point", "point", "point"]);
        expect(series?.getAttribute("data-kind")).toBe("rule");
        wrapper.unmount();
    });

    it("Chart.Points end=base places a dumbbell's other head", async () => {
        const into: Into = { current: null };
        const wrapper = await chart(
            DUMBBELL,
            () => [h(Chart.Points), h(Chart.Points, { end: "base" })],
            into,
        );
        const view = into.current?.engine.get("view").series[0];
        if (!view) throw new Error("no series");
        const points = part(wrapper.element, "point");
        expect(points).toHaveLength(6);
        expect(points.map((point) => point.getAttribute("cx"))).toEqual([
            ...[0, 1, 2].map((i) => String(view.points[i * 2])),
            ...[0, 1, 2].map((i) => String(view.base[i * 2])),
        ]);
        wrapper.unmount();
    });
});
