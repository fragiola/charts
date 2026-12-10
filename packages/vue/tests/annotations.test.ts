// The annotation parts in Vue (Issue #64), as packages/react's tests/annotations.test.tsx checks
// them: `Chart.Annotations` draws a `Chart.Annotation` (a `line`, a `rect` or a `circle`) per
// annotation of the document, unstyled and with no text; the label is the app's own SVG at the
// core's anchor. `Chart.Root`'s `annotations` brings them to the model.
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h, nextTick, ref, type VNodeChild } from "vue";
import { renderToString } from "vue/server-renderer";
import {
    type Annotation,
    type AnnotationView,
    Chart,
    type ChartAnnotationState,
    type ChartContextValue,
    type ChartDocument,
    createChartData,
} from "../src/index.ts";
import { Capture, fakeHost } from "./fixtures/chart.ts";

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

/** A root over DOCUMENT with `annotations`, its plot holding `plot()`. */
async function chart(
    plot: () => VNodeChild,
    annotations: () => readonly Annotation[] = () => ANNOTATIONS,
    into?: Into,
) {
    const store = data();
    const wrapper = mount(
        () =>
            h(
                Chart.Root,
                {
                    document: DOCUMENT,
                    data: store,
                    annotations: annotations(),
                    host: HOST,
                },
                () => [
                    h(Chart.Plot, null, () => [plot()]),
                    ...(into ? [h(Capture, { into })] : []),
                ],
            ),
        { attachTo: document.body },
    );
    await nextTick();
    return wrapper;
}

describe("Chart.Annotations and Chart.Annotation", () => {
    it("draw a line, a rect and a circle per annotation, unstyled and with no text", async () => {
        const wrapper = await chart(() => h(Chart.Annotations));
        const container = wrapper.element;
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
        wrapper.unmount();
    });

    it("take the app's slot (its own label at the anchor), a kind, and the state", async () => {
        const states: ChartAnnotationState[] = [];
        const labelled = ({ annotation }: { annotation: AnnotationView }) =>
            h("g", { key: annotation.annotationId }, [
                h(Chart.Annotation, {
                    annotation,
                    class: `note-${annotation.annotationId}`,
                }),
                h(
                    "text",
                    { x: annotation.label.x, y: annotation.label.y },
                    annotation.annotationId,
                ),
            ]);
        const wrapper = await chart(() =>
            h(Chart.Annotations, { kind: "line" }, { default: labelled }),
        );
        const shapes = part(wrapper.element, "annotation");
        expect(shapes.map((shape) => shape.getAttribute("class"))).toEqual([
            "note-target",
        ]);
        expect(wrapper.element.querySelector("text")?.textContent).toBe(
            "target",
        );
        wrapper.unmount();
        // the state, through the render slot
        const rendered = await chart(() =>
            h(
                Chart.Annotations,
                { kind: "line" },
                {
                    default: ({ annotation }: { annotation: AnnotationView }) =>
                        h(
                            Chart.Annotation,
                            { annotation },
                            {
                                render: ({
                                    props,
                                    state,
                                }: {
                                    props: Record<string, unknown>;
                                    state: ChartAnnotationState;
                                }) => {
                                    states.push(state);
                                    return h("line", props);
                                },
                            },
                        ),
                },
            ),
        );
        expect(states.at(-1)).toMatchObject({
            inPlot: true,
            annotation: { kind: "line", dimension: "y" },
        });
        rendered.unmount();
    });

    it("follow a zoom, say when they leave the plot, and the model's commands", async () => {
        const into: Into = { current: null };
        const wrapper = await chart(
            () => h(Chart.Annotations),
            undefined,
            into,
        );
        const circle = () =>
            wrapper.element.querySelector('[data-annotation-id="peak"]');
        const before = circle()?.getAttribute("cx");
        into.current?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [0, 50],
        });
        await nextTick();
        expect(circle()?.getAttribute("cx")).not.toBe(before);
        into.current?.model.run("viewport.zoom", {
            axisId: "x",
            domain: [80, 100],
        });
        await nextTick();
        expect(circle()?.hasAttribute("data-in-plot")).toBe(false);
        into.current?.model.run("annotation.remove", { annotationId: "peak" });
        await nextTick();
        expect(part(wrapper.element, "annotation")).toHaveLength(2);
        wrapper.unmount();
    });

    it("are in the first render: the root seeds the model with them (a server render)", async () => {
        const html = await renderToString(
            h(
                Chart.Root,
                {
                    document: DOCUMENT,
                    data: data(),
                    annotations: ANNOTATIONS,
                    host: HOST,
                    initialSize: { width: 400, height: 200 },
                },
                () => [h(Chart.Plot, null, () => [h(Chart.Annotations)])],
            ),
        );
        expect(html.match(/data-charts-part="annotation"/g)).toHaveLength(3);
    });

    it("a new annotations prop is brought to the model; one that is equal runs nothing", async () => {
        const into: Into = { current: null };
        const current = ref<readonly Annotation[]>(ANNOTATIONS);
        const wrapper = await chart(
            () => h(Chart.Annotations),
            () => current.value,
            into,
        );
        const commits: string[] = [];
        into.current?.model.subscribe((event) => commits.push(event.command));
        current.value = [...ANNOTATIONS];
        await nextTick();
        expect(commits).toEqual([]);
        current.value = ANNOTATIONS.slice(1);
        await nextTick();
        await nextTick();
        expect(commits).toEqual(["batch"]);
        expect(part(wrapper.element, "annotation")).toHaveLength(2);
        wrapper.unmount();
    });
});
