// The annotation parts (Issue #64): `Chart.Annotations` draws a `Chart.Annotation` (a `line`, a
// `rect` or a `circle`) per annotation of the document, unstyled and with no text; the label is
// the app's own SVG at the core's anchor. `Chart.Root annotations` brings them to the model.
import { act, cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import {
    type Annotation,
    type AnnotationView,
    Chart,
    type ChartAnnotationState,
    type ChartContextValue,
    type ChartDocument,
    createChartData,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.tsx";

afterEach(cleanup);

type Into = { current: ChartContextValue | null };
const HOST = fakeHost();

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

describe("Chart.Annotations and Chart.Annotation", () => {
    it("draw a line, a rect and a circle per annotation, unstyled and with no text", () => {
        const { container } = render(
            <Chart.Root
                document={DOCUMENT}
                data={data()}
                annotations={ANNOTATIONS}
                host={HOST}
            >
                <Chart.Plot>
                    <Chart.Annotations />
                </Chart.Plot>
            </Chart.Root>,
        );
        const [layer] = part(container, "annotations");
        expect(layer?.tagName).toBe("g");
        const shapes = part(container, "annotation");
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
        // unstyled: no class, no style, no stroke or fill, and no text
        expect(
            container.querySelectorAll("[class], [fill], [stroke]"),
        ).toHaveLength(0);
        expect(shapes.filter((shape) => shape.hasAttribute("style"))).toEqual(
            [],
        );
        expect(container.querySelector("svg")?.textContent).toBe("");
    });

    it("take the app's children (its own label at the anchor), a kind, and the state", () => {
        const states: ChartAnnotationState[] = [];
        const labelled = (annotation: AnnotationView) => (
            <g key={annotation.annotationId}>
                <Chart.Annotation
                    annotation={annotation}
                    className={(state) => {
                        states.push(state);
                        return `note-${state.annotation.annotationId}`;
                    }}
                />
                <text x={annotation.label.x} y={annotation.label.y}>
                    {annotation.annotationId}
                </text>
            </g>
        );
        const { container } = render(
            <Chart.Root
                document={DOCUMENT}
                data={data()}
                annotations={ANNOTATIONS}
                host={HOST}
            >
                <Chart.Plot>
                    <Chart.Annotations kind="line">
                        {labelled}
                    </Chart.Annotations>
                </Chart.Plot>
            </Chart.Root>,
        );
        const shapes = part(container, "annotation");
        expect(shapes.map((shape) => shape.getAttribute("class"))).toEqual([
            "note-target",
        ]);
        expect(container.querySelector("text")?.textContent).toBe("target");
        expect(states.at(-1)).toMatchObject({
            inPlot: true,
            annotation: { kind: "line", dimension: "y" },
        });
    });

    it("follow a zoom, say when they leave the plot, and the model's commands", () => {
        const into: Into = { current: null };
        const { container } = render(
            <Chart.Root
                document={DOCUMENT}
                data={data()}
                annotations={ANNOTATIONS}
                host={HOST}
            >
                <Chart.Plot>
                    <Chart.Annotations />
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>,
        );
        const circle = () =>
            container.querySelector('[data-annotation-id="peak"]');
        const before = circle()?.getAttribute("cx");
        act(() => {
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [0, 50],
            });
        });
        expect(circle()?.getAttribute("cx")).not.toBe(before);
        act(() => {
            into.current?.model.run("viewport.zoom", {
                axisId: "x",
                domain: [80, 100],
            });
        });
        expect(circle()?.hasAttribute("data-in-plot")).toBe(false);
        act(() => {
            into.current?.model.run("annotation.remove", {
                annotationId: "peak",
            });
        });
        expect(part(container, "annotation")).toHaveLength(2);
    });

    it("are in the first render: the root seeds the model with them (a server render)", () => {
        const html = renderToString(
            <Chart.Root
                document={DOCUMENT}
                data={data()}
                annotations={ANNOTATIONS}
                host={HOST}
                initialSize={{ width: 400, height: 200 }}
            >
                <Chart.Plot>
                    <Chart.Annotations />
                </Chart.Plot>
            </Chart.Root>,
        );
        expect(html.match(/data-charts-part="annotation"/g)).toHaveLength(3);
    });

    it("a new annotations prop is brought to the model; one that is equal runs nothing", () => {
        const into: Into = { current: null };
        const store = data();
        const view = (annotations: readonly Annotation[]) => (
            <Chart.Root
                document={DOCUMENT}
                data={store}
                annotations={annotations}
                host={HOST}
            >
                <Chart.Plot>
                    <Chart.Annotations />
                </Chart.Plot>
                <Capture into={into} />
            </Chart.Root>
        );
        const { rerender, container } = render(view(ANNOTATIONS));
        const commits: string[] = [];
        into.current?.model.subscribe((event) => commits.push(event.command));
        rerender(view([...ANNOTATIONS]));
        expect(commits).toEqual([]);
        rerender(view(ANNOTATIONS.slice(1)));
        expect(commits).toEqual(["batch"]);
        expect(part(container, "annotation")).toHaveLength(2);
    });
});
