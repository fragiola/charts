// The rule kind in the Angular parts, as packages/react's tests/rules.test.tsx checks them:
// `*chartRules` and `[chartRule]` (a `path` per point from its base end to its value end, caps
// from an input), `*chartPoints` with `end: 'base'` for a dumbbell's other head, and a rule
// series' default structure.
import { describe, expect, it } from "vitest";
import type { ChartRuleState, SeriesSpec } from "../src/index.ts";
import { fakeHost } from "./fixtures/chart.ts";
import { hostOf, part } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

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

function probe(state: ChartRuleState): string {
    return [
        state.seriesId,
        state.seriesIndex,
        state.orientation,
        state.fields?.base,
        state.selected,
        state.hovered,
        state.rule.x,
        state.rule.base,
    ].join(" ");
}

/** A chart from rows, with the given content inside its root. */
const rows = async (series: unknown, content: string) => {
    const rendered = await render(
        hostOf(
            `<div chartRoot [rows]="records" [series]="series" [host]="host" [chartRef]="capture">${content}</div>`,
            { records: SCORES, series, host: fakeHost(), probe },
        ),
    );
    await settle(rendered.fixture);
    return rendered;
};

describe("*chartRules and [chartRule]", () => {
    it("draw a path per rule, marked and unstyled, with the series' data attributes", async () => {
        const { element } = await rows(
            DUMBBELL,
            `<svg chartPlot><svg:g chartSeries><ng-template chartSeriesTemplate><svg:path *chartRules="let rule" [chartRule]="rule" /></ng-template></svg:g></svg>`,
        );
        const rules = part(element, "rule");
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
        // unstyled: no class, no style and no text on a rule
        expect(
            rules.filter(
                (rule) =>
                    rule.hasAttribute("class") || rule.hasAttribute("style"),
            ),
        ).toEqual([]);
        expect(rules.map((rule) => rule.textContent)).toEqual(["", "", ""]);
        const [series] = part(element, "series");
        expect(series?.getAttribute("data-orientation")).toBe("horizontal");
        expect(series?.hasAttribute("data-curve")).toBe(false);
    });

    it("draws caps across each end from its cap input, and gives its point in the state", async () => {
        const { element } = await rows(
            DUMBBELL,
            `<svg chartPlot><svg:g chartSeries><ng-template chartSeriesTemplate><svg:path *chartRules="let rule" [chartRule]="rule" [cap]="6" #one="chartRule" [attr.data-test]="probe(one.state())" /></ng-template></svg:g></svg>`,
        );
        const [first] = part(element, "rule");
        // the segment, then a cap across its base end and one across its value end
        expect(first?.getAttribute("d")?.match(/M/g)).toHaveLength(3);
        expect(first?.getAttribute("data-test")).toBe(
            "after 1 horizontal 20 false false 30 20",
        );
    });

    it("marks the hovered rule, at its point", async () => {
        const { element, fixture, component } = await rows(
            LOLLIPOP,
            `<svg chartPlot><svg:g chartSeries><ng-template chartSeriesTemplate><svg:path *chartRules="let rule" [chartRule]="rule" /></ng-template></svg:g></svg>`,
        );
        const view = component.chart?.engine.get("view").series[0];
        if (!view) throw new Error("no series");
        component.chart?.engine.run("hover-at", {
            x: view.points[2] as number,
            y: view.points[3] as number,
        });
        await settle(fixture);
        expect(
            part(element, "rule").map((rule) =>
                rule.hasAttribute("data-hovered"),
            ),
        ).toEqual([false, true, false]);
    });
});

describe("a rule series' points", () => {
    it("the default structure draws its rules, then a point at each value end", async () => {
        const { element } = await rows(
            LOLLIPOP,
            `<svg chartPlot><svg:g chartSeries /></svg>`,
        );
        const [series] = part(element, "series");
        expect(
            [...(series?.children ?? [])].map((child) =>
                child.getAttribute("data-charts-part"),
            ),
        ).toEqual(["rule", "rule", "rule", "point", "point", "point"]);
        expect(series?.getAttribute("data-kind")).toBe("rule");
    });

    it("*chartPoints with end: 'base' places a dumbbell's other head", async () => {
        const { element, component } = await rows(
            DUMBBELL,
            `<svg chartPlot><svg:g chartSeries><ng-template chartSeriesTemplate><svg:circle *chartPoints="let point" [chartPoint]="point" /><svg:circle *chartPoints="let point; end: 'base'" [chartPoint]="point" /></ng-template></svg:g></svg>`,
        );
        const view = component.chart?.engine.get("view").series[0];
        if (!view) throw new Error("no series");
        const points = part(element, "point");
        expect(points).toHaveLength(6);
        expect(points.map((point) => point.getAttribute("cx"))).toEqual([
            ...[0, 1, 2].map((i) => String(view.points[i * 2])),
            ...[0, 1, 2].map((i) => String(view.base[i * 2])),
        ]);
    });
});
