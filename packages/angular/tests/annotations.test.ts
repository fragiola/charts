// The annotation parts in Angular, as packages/react's tests/annotations.test.tsx checks them:
// `[chartAnnotations]` draws a `[chartAnnotation]` (a `line`, a `rect` or a `circle`) per
// annotation of the document, unstyled and with no text; the label is the app's own SVG at the
// core's anchor. The root's `annotations` input brings them to the model.
import { signal } from "@angular/core";
import { describe, expect, it } from "vitest";
import {
    type Annotation,
    type ChartAnnotationState,
    type ChartDocument,
    createChartData,
} from "../src/index.ts";
import { fakeHost } from "./fixtures/chart.ts";
import { hostOf, part } from "./fixtures/host.ts";
import { render, settle } from "./fixtures/render.ts";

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

const probe = (state: ChartAnnotationState) =>
    `${state.annotation.annotationId} ${state.annotation.kind} ${state.inPlot}`;

/** A chart over DOCUMENT with the annotations, the given parts in its plot. */
async function annotated(plot: string, annotations = signal(ANNOTATIONS)) {
    const rendered = await render(
        hostOf(
            `<div chartRoot [document]="document" [data]="data" [annotations]="annotations()" [host]="host" [chartRef]="capture"><svg chartPlot>${plot}</svg></div>`,
            {
                document: DOCUMENT,
                data: data(),
                annotations,
                host: fakeHost(),
                probe,
            },
        ),
    );
    await settle(rendered.fixture);
    return rendered;
}

describe("[chartAnnotations] and [chartAnnotation]", () => {
    it("draw a line, a rect and a circle per annotation, unstyled and with no text", async () => {
        const { element } = await annotated(`<svg:g chartAnnotations />`);
        const [layer] = part(element, "annotations");
        expect(layer?.tagName).toBe("g");
        const shapes = part(element, "annotation");
        expect(
            shapes.map((shape) => [
                shape.tagName,
                shape.getAttribute("data-annotation-id"),
                shape.getAttribute("data-kind"),
                shape.hasAttribute("data-in-plot"),
            ]),
        ).toEqual([
            ["rect", "forecast", "band", true],
            ["line", "target", "line", true],
            ["circle", "peak", "point", true],
        ]);
        const own = (shape: Element) =>
            shape
                .getAttributeNames()
                .filter((name) => !name.startsWith("_ng"))
                .sort();
        expect(shapes.map(own)).toEqual([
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
        ]);
        expect(shapes[1]?.getAttribute("y1")).toBe(
            shapes[1]?.getAttribute("y2"),
        );
        // unstyled: no class, no style, no stroke or fill, and no text
        expect(
            element.querySelectorAll("svg [class], svg [fill], svg [stroke]"),
        ).toHaveLength(0);
        expect(shapes.filter((shape) => shape.hasAttribute("style"))).toEqual(
            [],
        );
        expect(element.querySelector("svg")?.textContent?.trim()).toBe("");
    });

    it("take the app's template (its own label at the anchor), a kind, and the state", async () => {
        const { element } = await annotated(
            `<svg:g chartAnnotations kind="line"><ng-template chartAnnotationsTemplate let-annotation><svg:line [chartAnnotation]="annotation" #one="chartAnnotation" [attr.data-test]="probe(one.state())" [class]="'note-' + annotation.annotationId" /><svg:text [attr.x]="annotation.label.x" [attr.y]="annotation.label.y">{{ annotation.annotationId }}</svg:text></ng-template></svg:g>`,
        );
        const shapes = part(element, "annotation");
        expect(shapes.map((shape) => shape.getAttribute("class"))).toEqual([
            "note-target",
        ]);
        expect(shapes[0]?.getAttribute("data-test")).toBe("target line true");
        expect(element.querySelector("text")?.textContent).toBe("target");
    });

    it("follow a zoom, say when they leave the plot, and the model's commands", async () => {
        const { element, fixture, component } = await annotated(
            `<svg:g chartAnnotations />`,
        );
        const circle = () =>
            element.querySelector('[data-annotation-id="peak"]');
        const before = circle()?.getAttribute("cx");
        component.chart?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 50],
        });
        await settle(fixture);
        expect(circle()?.getAttribute("cx")).not.toBe(before);
        component.chart?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [80, 100],
        });
        await settle(fixture);
        expect(circle()?.hasAttribute("data-in-plot")).toBe(false);
        component.chart?.model.run("annotation.remove", {
            annotationId: "peak",
        });
        await settle(fixture);
        expect(part(element, "annotation")).toHaveLength(2);
    });

    it("a new annotations input is brought to the model; one that is equal runs nothing", async () => {
        const annotations = signal(ANNOTATIONS);
        const { element, fixture, component } = await annotated(
            `<svg:g chartAnnotations />`,
            annotations,
        );
        const commits: string[] = [];
        component.chart?.model.subscribe((event) =>
            commits.push(event.command),
        );
        annotations.set([...ANNOTATIONS]);
        await settle(fixture);
        expect(commits).toEqual([]);
        annotations.set(ANNOTATIONS.slice(1));
        await settle(fixture);
        expect(commits).toEqual(["batch"]);
        expect(part(element, "annotation")).toHaveLength(2);
    });
});
