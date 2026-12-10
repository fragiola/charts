// The annotation parts in Svelte, as packages/react's tests/annotations.test.tsx checks them:
// `Chart.Annotations` draws a `Chart.Annotation` (a `line`, a `rect` or a `circle`) per
// annotation of the document, unstyled and with no text; the label is the app's own SVG at the
// core's anchor. `Chart.Root annotations` brings them to the model (and seeds a server render:
// tests/server.test.ts).
import { render } from "@testing-library/svelte";
import { tick } from "svelte";
import { describe, expect, it } from "vitest";
import {
    type Annotation,
    type ChartAnnotationState,
    type ChartContextValue,
    type ChartDocument,
    createChartData,
} from "../src/index.js";
import AnnotationsChart from "./fixtures/annotations-chart.svelte";

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear", extent: [0, 100] },
        { id: "y", dimension: "y", scale: "linear", extent: [0, 10] },
    ],
    series: [{ id: "a", kind: "line", xAxisId: "x", yAxisId: "y" }],
};
const ANNOTATIONS: readonly Annotation[] = [
    {
        id: "forecast",
        kind: "band",
        ranges: [{ axisId: "x", range: [50, 75] }],
    },
    { id: "target", kind: "line", axisId: "y", value: 5 },
    { id: "peak", kind: "point", values: { x: 25, y: 8 } },
];

function data() {
    const store = createChartData();
    store.set("a", { x: [0, 50, 100], y: [1, 5, 9] });
    return store;
}

const part = (container: Element, name: string) => [
    ...container.querySelectorAll(`[data-charts-part="${name}"]`),
];

function draw(props: Record<string, unknown>) {
    let chart: ChartContextValue | undefined;
    const result = render(AnnotationsChart, {
        document: DOCUMENT,
        data: data(),
        annotations: ANNOTATIONS,
        capture: (value: ChartContextValue) => {
            chart = value;
        },
        ...props,
    } as never);
    return { ...result, chart: () => chart as ChartContextValue };
}

describe("Chart.Annotations and Chart.Annotation", () => {
    it("draw a line, a rect and a circle per annotation, unstyled and with no text", async () => {
        const { container } = draw({ scene: "bare" });
        await tick();
        const [layer] = part(container, "annotations");
        expect(layer?.tagName.toLowerCase()).toBe("g");
        const shapes = part(container, "annotation");
        expect(
            shapes.map((shape) => [
                shape.tagName.toLowerCase(),
                shape.getAttribute("data-annotation-id"),
                shape.getAttribute("data-kind"),
                shape.hasAttribute("data-in-plot"),
            ]),
        ).toEqual([
            ["rect", "forecast", "band", true],
            ["line", "target", "line", true],
            ["circle", "peak", "point", true],
        ]);
        expect(shapes.map((shape) => shape.getAttributeNames().sort())).toEqual(
            [
                [
                    "data-annotation-id",
                    "data-charts-part",
                    "data-in-plot",
                    "data-kind",
                    "height",
                    "width",
                    "x",
                    "y",
                ],
                [
                    "data-annotation-id",
                    "data-charts-part",
                    "data-in-plot",
                    "data-kind",
                    "x1",
                    "x2",
                    "y1",
                    "y2",
                ],
                [
                    "cx",
                    "cy",
                    "data-annotation-id",
                    "data-charts-part",
                    "data-in-plot",
                    "data-kind",
                    "r",
                ],
            ],
        );
        expect(shapes[1]?.getAttribute("y1")).toBe(
            shapes[1]?.getAttribute("y2"),
        );
        // unstyled: no class, no stroke or fill, and no text
        expect(
            container.querySelectorAll("[class], [fill], [stroke]"),
        ).toHaveLength(0);
        expect(shapes.filter((shape) => shape.hasAttribute("style"))).toEqual(
            [],
        );
        expect(container.querySelector("svg")?.textContent?.trim()).toBe("");
    });

    it("take the app's children (its own label at the anchor), a kind, and the state", async () => {
        const seen: ChartAnnotationState[] = [];
        const { container } = draw({ scene: "labelled", seen });
        await tick();
        const shapes = part(container, "annotation");
        expect(shapes.map((shape) => shape.getAttribute("class"))).toEqual([
            "note-target",
        ]);
        expect(container.querySelector("text")?.textContent).toBe("target");
        expect(seen.at(-1)).toMatchObject({
            inPlot: true,
            annotation: { kind: "line", dimension: "y" },
        });
    });

    it("follow a zoom, say when they leave the plot, and the model's commands", async () => {
        const { container, chart } = draw({ scene: "bare" });
        await tick();
        const circle = () =>
            container.querySelector('[data-annotation-id="peak"]');
        const before = circle()?.getAttribute("cx");
        chart().model.run("viewport.zoom", { axisId: "x", domain: [0, 50] });
        await tick();
        expect(circle()?.getAttribute("cx")).not.toBe(before);
        chart().model.run("viewport.zoom", { axisId: "x", domain: [80, 100] });
        await tick();
        expect(circle()?.hasAttribute("data-in-plot")).toBe(false);
        chart().model.run("annotation.remove", { annotationId: "peak" });
        await tick();
        expect(part(container, "annotation")).toHaveLength(2);
    });

    it("a new annotations prop is brought to the model; one that is equal runs nothing", async () => {
        const { container, chart, rerender } = draw({ scene: "bare" });
        await tick();
        const commits: string[] = [];
        chart().model.subscribe((event) => commits.push(event.command));
        await rerender({ annotations: [...ANNOTATIONS] });
        expect(commits).toEqual([]);
        await rerender({ annotations: ANNOTATIONS.slice(1) });
        expect(commits).toEqual(["batch"]);
        expect(part(container, "annotation")).toHaveLength(2);
    });
});
