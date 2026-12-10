// The rule kind in the Svelte parts, as packages/react's tests/rules.test.tsx checks them:
// `Chart.Rules` and `Chart.Rule` (a `path` per point from its base end to its value end, caps
// from a prop), `Chart.Points end` for a dumbbell's other head, and a rule series' default
// structure.
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import type {
    ChartContextValue,
    ChartRuleState,
    SeriesSpec,
} from "../src/index.js";
import RulesChart from "./fixtures/rules-chart.svelte";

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

function draw(props: Record<string, unknown>) {
    let chart: ChartContextValue | undefined;
    const result = render(RulesChart, {
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    } as never);
    return { ...result, chart: () => chart as ChartContextValue };
}

describe("Chart.Rules and Chart.Rule", () => {
    it("draw a path per rule, marked and unstyled, with the series' data attributes", async () => {
        const { container } = draw({
            scene: "rules",
            rows: SCORES,
            series: DUMBBELL,
        });
        await tick();
        const rules = part(container, "rule");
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
        for (const rule of rules) {
            expect(rule.getAttribute("d")).toMatch(/^M[\d.,-]+L[\d.,-]+$/);
        }
        // unstyled: no class anywhere, and no style on a rule
        expect(container.querySelectorAll("[class]")).toHaveLength(0);
        expect(rules.filter((rule) => rule.hasAttribute("style"))).toEqual([]);
        expect(container.textContent?.trim()).toBe("");
        expect(
            [...container.querySelectorAll("svg *")].filter(
                (element) => !element.hasAttribute("data-charts-part"),
            ),
        ).toEqual([]);
    });

    it("draws caps across each end from its cap prop, and gives its point in the state", async () => {
        const seen: ChartRuleState[] = [];
        const { container } = draw({
            scene: "capped",
            rows: SCORES,
            series: DUMBBELL,
            seen,
        });
        await tick();
        const [first] = part(container, "rule");
        expect(first?.getAttribute("d")?.match(/M/g)).toHaveLength(3);
        const last = seen.filter((state) => state.rule.index === 0).at(-1);
        expect(last).toMatchObject({
            seriesId: "after",
            seriesIndex: 1,
            orientation: "horizontal",
            fields: { base: 20 },
            selected: false,
            hovered: false,
            rule: { index: 0, x: 30, base: 20 },
        });
        const capped = draw({
            scene: "rules-cap",
            rows: SCORES,
            series: DUMBBELL,
        });
        await tick();
        expect(
            part(capped.container, "rule")[0]?.getAttribute("d")?.match(/M/g),
        ).toHaveLength(3);
    });

    it("marks the hovered rule, at its point", async () => {
        const { container, chart } = draw({
            scene: "rules",
            rows: SCORES,
            series: LOLLIPOP,
        });
        await tick();
        const view = chart().engine.get("view").series[0];
        if (!view) throw new Error("no series");
        chart().engine.run("hover-at", {
            x: view.points[2] as number,
            y: view.points[3] as number,
        });
        await tick();
        expect(
            part(container, "rule").map((rule) =>
                rule.hasAttribute("data-hovered"),
            ),
        ).toEqual([false, true, false]);
    });
});

describe("a rule series' points", () => {
    it("the default structure draws its rules, then a point at each value end", async () => {
        const { container } = draw({
            scene: "default",
            rows: SCORES,
            series: LOLLIPOP,
        });
        await tick();
        const [series] = part(container, "series");
        expect(
            [...(series?.children ?? [])].map((child) =>
                child.getAttribute("data-charts-part"),
            ),
        ).toEqual(["rule", "rule", "rule", "point", "point", "point"]);
        expect(series?.getAttribute("data-kind")).toBe("rule");
    });

    it("Chart.Points end=base places a dumbbell's other head", async () => {
        const { container, chart } = draw({
            scene: "ends",
            rows: SCORES,
            series: DUMBBELL,
        });
        await tick();
        const view = chart().engine.get("view").series[0];
        if (!view) throw new Error("no series");
        const points = part(container, "point");
        expect(points).toHaveLength(6);
        expect(points.map((point) => point.getAttribute("cx"))).toEqual([
            ...[0, 1, 2].map((i) => String(view.points[i * 2])),
            ...[0, 1, 2].map((i) => String(view.base[i * 2])),
        ]);
    });
});
