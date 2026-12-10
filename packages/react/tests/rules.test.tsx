// The rule kind in the React parts (Epic #62, Issue #58): `Chart.Rules` and `Chart.Rule` (a
// `path` per point from its base end to its value end, caps from a prop), `Chart.Points end`
// for a dumbbell's other head, and a rule series' default structure.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
    Chart,
    type ChartContextValue,
    type ChartRuleDatum,
    type ChartRuleState,
    type SeriesSpec,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.tsx";

afterEach(cleanup);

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

describe("Chart.Rules and Chart.Rule", () => {
    it("draw a path per rule, marked and unstyled, with the series' data attributes", () => {
        const { container } = render(
            <Chart.Root rows={SCORES} series={DUMBBELL} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>{() => <Chart.Rules />}</Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        const rules = part(container, "rule");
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
        expect(container.querySelectorAll("[class]")).toHaveLength(0);
        expect(rules.filter((rule) => rule.hasAttribute("style"))).toEqual([]);
        expect(container.textContent).toBe("");
        expect(
            [...container.querySelectorAll("*")].filter(
                (element) => !element.hasAttribute("data-charts-part"),
            ),
        ).toEqual([]);
    });

    it("draws caps across each end from its cap prop, and gives its point in the state", () => {
        const states: ChartRuleState[] = [];
        const rule = (datum: ChartRuleDatum) => (
            <Chart.Rule
                rule={datum}
                cap={6}
                className={(state) => {
                    states.push(state);
                    return undefined;
                }}
            />
        );
        const { container } = render(
            <Chart.Root rows={SCORES} series={DUMBBELL} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>
                        {() => <Chart.Rules>{rule}</Chart.Rules>}
                    </Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        const [first] = part(container, "rule");
        // the segment, then a cap across its base end and one across its value end
        expect(first?.getAttribute("d")?.match(/M/g)).toHaveLength(3);
        const last = states.filter((state) => state.rule.index === 0).at(-1);
        expect(last).toMatchObject({
            seriesId: "after",
            seriesIndex: 1,
            orientation: "horizontal",
            fields: { base: 20 },
            selected: false,
            hovered: false,
            rule: { index: 0, x: 30, base: 20 },
        });
        // `Chart.Rules cap` caps the default rules
        cleanup();
        const capped = render(
            <Chart.Root rows={SCORES} series={DUMBBELL} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>{() => <Chart.Rules cap={4} />}</Chart.Series>
                </Chart.Plot>
            </Chart.Root>,
        );
        expect(
            part(capped.container, "rule")[0]?.getAttribute("d")?.match(/M/g),
        ).toHaveLength(3);
    });

    it("marks the hovered rule, at its point", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Chart.Root rows={SCORES} series={LOLLIPOP} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>{() => <Chart.Rules />}</Chart.Series>
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const view = into.current?.engine.get("view").series[0];
        if (!view) throw new Error("no series");
        act(() => {
            into.current?.engine.run("hover-at", {
                x: view.points[2] as number,
                y: view.points[3] as number,
            });
        });
        expect(
            part(container, "rule").map((rule) =>
                rule.hasAttribute("data-hovered"),
            ),
        ).toEqual([false, true, false]);
    });
});

describe("a rule series' points", () => {
    it("the default structure draws its rules, then a point at each value end", () => {
        const { container } = render(
            <Chart.Root rows={SCORES} series={LOLLIPOP} host={HOST}>
                <Chart.Plot>
                    <Chart.Series />
                </Chart.Plot>
            </Chart.Root>,
        );
        const [series] = part(container, "series");
        expect(
            [...(series?.children ?? [])].map((child) =>
                child.getAttribute("data-charts-part"),
            ),
        ).toEqual(["rule", "rule", "rule", "point", "point", "point"]);
        expect(series?.getAttribute("data-kind")).toBe("rule");
    });

    it("Chart.Points end=base places a dumbbell's other head", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Chart.Root rows={SCORES} series={DUMBBELL} host={HOST}>
                <Chart.Plot>
                    <Chart.Series>
                        {() => (
                            <>
                                <Chart.Points />
                                <Chart.Points end="base" />
                            </>
                        )}
                    </Chart.Series>
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const view = into.current?.engine.get("view").series[0];
        if (!view) throw new Error("no series");
        const points = part(container, "point");
        expect(points).toHaveLength(6);
        expect(points.map((point) => point.getAttribute("cx"))).toEqual([
            ...[0, 1, 2].map((i) => String(view.points[i * 2])),
            ...[0, 1, 2].map((i) => String(view.base[i * 2])),
        ]);
    });
});
