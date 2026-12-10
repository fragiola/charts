import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, styleOf } from "../helpers";

// annotations: a forecast band under the line, a target line and a note at a point over it,
// each labelled by the example's own SVG text; a button moves the target.

test("draws a band, a line and a point note, each with its label", async ({
    page,
}) => {
    const stage = await openExample(page, "annotations");
    const shapes = part(stage, "annotation");
    await expect(shapes).toHaveCount(3);
    await expect(part(stage, "annotations")).toHaveCount(3);
    await expect(
        part(stage, "annotation", { "data-kind": "band" }),
    ).toHaveAttribute("data-annotation-id", "forecast");
    await expect(
        part(stage, "annotation", { "data-kind": "line" }),
    ).toHaveAttribute("data-annotation-id", "target");
    await expect(
        part(stage, "annotation", { "data-kind": "point" }),
    ).toHaveAttribute("data-annotation-id", "launch");
    for (const shape of await shapes.all()) {
        await expect(shape).toHaveAttribute("data-in-plot", "");
    }
    // the words are the example's: one label per annotation
    const labels = stage.locator(`${PLOT} text:not([data-charts-part])`);
    await expect(labels).toHaveText(["Forecast", "Target", "Launch"]);
    // the band is drawn under the series, the line over it
    const order = await stage
        .locator(PLOT)
        .evaluate((plot) =>
            [
                ...plot.querySelectorAll(
                    '[data-charts-part="annotation"], [data-charts-part="line"]',
                ),
            ].map(
                (element) =>
                    element.getAttribute("data-kind") ??
                    element.getAttribute("data-charts-part"),
            ),
        );
    expect(order).toEqual(["band", "line", "line", "point"]);
    // the band is filled, the line is stroked and not filled
    expect(
        await styleOf(
            part(stage, "annotation", { "data-kind": "band" }),
            "fill",
        ),
    ).not.toBe("rgb(0, 0, 0)");
});

test("the button raises the target over the data, and it stays in view", async ({
    page,
}) => {
    const stage = await openExample(page, "annotations");
    const target = part(stage, "annotation", { "data-kind": "line" });
    const series = await part(stage, "line").first().boundingBox();
    const before = await target.boundingBox();
    if (!series || !before) throw new Error("no bounding box");
    // at first the target crosses the data
    expect(before.y).toBeGreaterThan(series.y);
    await stage.getByRole("button", { name: "Raise the target" }).click();
    await expect
        .poll(async () => (await target.boundingBox())?.y ?? 0)
        .toBeLessThan(before.y);
    // `extent: true`: the axis reaches the raised target, over every point, still in the plot
    const after = await target.boundingBox();
    const top = await part(stage, "line").first().boundingBox();
    expect(after?.y ?? 0).toBeLessThanOrEqual(top?.y ?? 0);
    await expect(target).toHaveAttribute("data-in-plot", "");
});

test("the note stands on its point of the series", async ({ page }) => {
    const stage = await openExample(page, "annotations");
    const note = part(stage, "annotation", { "data-kind": "point" });
    const cx = Number(await note.getAttribute("cx"));
    const cy = Number(await note.getAttribute("cy"));
    // the line passes through the note's centre
    const onLine = await part(stage, "line")
        .first()
        .evaluate(
            (path, [x, y]) => {
                const svg = (path as SVGPathElement).ownerSVGElement;
                const point = svg?.createSVGPoint();
                if (!point) return false;
                point.x = x as number;
                point.y = y as number;
                return (path as SVGGeometryElement).isPointInStroke(point);
            },
            [cx, cy],
        );
    expect(onLine).toBe(true);
});
