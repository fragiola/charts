import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// undo-redo: a history of views kept by app code, restored through the model's commands.

test("a zoom is one step: Undo takes it back, Redo applies it again", async ({
    page,
}) => {
    const stage = await openExample(page, "undo-redo");
    const root = part(stage, "root");
    const undo = stage.getByRole("button", { name: "Undo" });
    const redo = stage.getByRole("button", { name: "Redo" });
    const steps = stage.getByTestId("steps");
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();
    await expect(steps).toHaveText("0 steps to undo");
    const point = await pointIn(stage.locator(PLOT));
    await page.mouse.move(point.x, point.y);
    // several wheel events of one gesture: one step
    await page.mouse.wheel(0, -300);
    await page.mouse.wheel(0, -300);
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect(steps).toHaveText("1 step to undo");
    await undo.click();
    await expect(root).not.toHaveAttribute("data-zoomed");
    await expect(steps).toHaveText("0 steps to undo");
    await expect(redo).toBeEnabled();
    await redo.click();
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect(redo).toBeDisabled();
});

test("a selection is a step, a hidden series is not, and a new step drops the redo", async ({
    page,
}) => {
    const stage = await openExample(page, "undo-redo");
    const undo = stage.getByRole("button", { name: "Undo" });
    const redo = stage.getByRole("button", { name: "Redo" });
    const steps = stage.getByTestId("steps");
    const plot = stage.locator(PLOT);
    // the keyboard selects a point: Enter on a series opens it, Enter on a point selects it
    await plot.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(part(stage, "point")).toHaveCount(1);
    await expect(steps).toHaveText("1 step to undo");
    await stage.getByRole("button", { name: "Porto" }).click();
    await expect(part(stage, "line")).toHaveCount(1);
    await expect(steps).toHaveText("1 step to undo");
    await undo.click();
    await expect(part(stage, "point")).toHaveCount(0);
    // undo is about the view: the legend's choice stays
    await expect(part(stage, "line")).toHaveCount(1);
    await expect(redo).toBeEnabled();
    await plot.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(part(stage, "point")).toHaveCount(1);
    await expect(redo).toBeDisabled();
});

test("Ctrl+Z and Ctrl+Shift+Z work while the chart has the focus", async ({
    page,
}) => {
    const stage = await openExample(page, "undo-redo");
    const root = part(stage, "root");
    const plot = stage.locator(PLOT);
    await plot.focus();
    await page.keyboard.press("+");
    await expect(root).toHaveAttribute("data-zoomed", "");
    await page.keyboard.press("Control+z");
    await expect(root).not.toHaveAttribute("data-zoomed");
    await page.keyboard.press("Control+Shift+Z");
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect(plot).toBeFocused();
});
