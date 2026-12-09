import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn, settled } from "../helpers";

// brush-select: a drag draws a rectangle over both axes, and the app selects what it holds
// (`pointsInBrush` and `selection.set`).

async function drag(
    page: import("@playwright/test").Page,
    from: { x: number; y: number },
    to: { x: number; y: number },
) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, {
        steps: 4,
    });
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await page.mouse.up();
}

test("a drag selects the points inside the rectangle, and only those", async ({
    page,
}) => {
    const stage = await openExample(page, "brush-select");
    const plot = stage.locator(PLOT);
    const selected = part(stage, "point").and(stage.locator("[data-selected]"));
    await expect(selected).toHaveCount(0);
    await expect(stage.getByTestId("selected")).toHaveText(
        "Drag over the points to select them",
    );

    const from = await pointIn(plot, 0.05, 0.05);
    const to = await pointIn(plot, 0.55, 0.95);
    await drag(page, from, to);
    await expect(part(stage, "brush")).toHaveCount(1);
    await expect(selected).not.toHaveCount(0);
    const count = await selected.count();
    await expect(stage.getByTestId("selected")).toHaveText(
        `${count} people selected`,
    );
    // every selected point is inside the rectangle, and every point inside it is selected
    const left = Math.min(from.x, to.x);
    const right = Math.max(from.x, to.x);
    const top = Math.min(from.y, to.y);
    const bottom = Math.max(from.y, to.y);
    const points = await part(stage, "point").evaluateAll((elements) =>
        elements.map((element) => {
            const box = element.getBoundingClientRect();
            return {
                x: box.x + box.width / 2,
                y: box.y + box.height / 2,
                selected: element.hasAttribute("data-selected"),
            };
        }),
    );
    for (const point of points) {
        const { x, y } = point;
        // a pixel of slack at the edges: the brush is in values, the boxes in rounded pixels
        if (x < left + 1 || x > right - 1 || y < top + 1 || y > bottom - 1) {
            if (
                x < left - 1 ||
                x > right + 1 ||
                y < top - 1 ||
                y > bottom + 1
            ) {
                expect(point.selected, `${x}, ${y} outside`).toBe(false);
            }
            continue;
        }
        expect(point.selected, `${x}, ${y} inside`).toBe(true);
    }
});

test("Escape clears the brush and keeps the selection; the button clears both", async ({
    page,
}) => {
    const stage = await openExample(page, "brush-select");
    const plot = stage.locator(PLOT);
    const selected = part(stage, "point").and(stage.locator("[data-selected]"));
    await drag(
        page,
        await pointIn(plot, 0.3, 0.1),
        await pointIn(plot, 0.9, 0.9),
    );
    await expect(selected).not.toHaveCount(0);
    const count = await selected.count();

    await plot.focus();
    await page.keyboard.press("Escape");
    await expect(part(stage, "brush")).toHaveCount(0);
    await settled(page);
    await expect(selected).toHaveCount(count);

    await stage.getByRole("button", { name: "Clear the selection" }).click();
    await expect(selected).toHaveCount(0);
    await expect(stage.getByTestId("selected")).toHaveText(
        "Drag over the points to select them",
    );
});
