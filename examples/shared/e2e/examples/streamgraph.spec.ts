import { expect, test } from "@playwright/test";
import { hoverPlot, openExample, part } from "../helpers";

// streamgraph: five areas on a wiggle baseline, the largest genre in the middle.

/** Each area's top and bottom on screen, by its series id. */
async function bands(stage: Parameters<typeof part>[0]) {
    const areas = part(stage, "series");
    const result = new Map<string, { top: number; bottom: number }>();
    for (const series of await areas.all()) {
        const id = await series.getAttribute("data-series-id");
        const box = await part(series, "area").boundingBox();
        if (!id || !box) throw new Error("an area with no box");
        result.set(id, { top: box.y, bottom: box.y + box.height });
    }
    return result;
}

test("piles five genres with the largest in the middle, on no zero line", async ({
    page,
}) => {
    const stage = await openExample(page, "streamgraph");
    await expect(part(stage, "area")).toHaveCount(5);
    // only the months' axis: a stream's value axis has no zero to show
    await expect(part(stage, "axis")).toHaveCount(1);
    const boxes = await bands(stage);
    const pop = boxes.get("Pop");
    if (!pop) throw new Error("no Pop area");
    const tops = [...boxes.values()].map((box) => box.top);
    const bottoms = [...boxes.values()].map((box) => box.bottom);
    // inside-out: Pop, the most listened, is neither the top layer nor the bottom one
    expect(pop.top).toBeGreaterThan(Math.min(...tops));
    expect(pop.bottom).toBeLessThan(Math.max(...bottoms));
});

test("the tooltip reads every genre at the pointer's month", async ({
    page,
}) => {
    const stage = await openExample(page, "streamgraph");
    await hoverPlot(page, stage);
    const tooltip = stage.getByTestId("tooltip");
    await expect(part(tooltip, "tooltip-label")).toHaveCount(5);
    await expect(part(tooltip, "tooltip-title")).toHaveText(/2025/);
});
