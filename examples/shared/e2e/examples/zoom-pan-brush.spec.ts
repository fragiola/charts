import { expect, test } from "@playwright/test";
import { openExample, PLOT, part, pointIn } from "../helpers";

// zoom-pan-brush: the gestures, the brush with its two handles, and brush-to-zoom as app code.

async function drag(
    page: import("@playwright/test").Page,
    from: { x: number; y: number },
    to: { x: number; y: number },
) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, to.y, { steps: 4 });
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await page.mouse.up();
}

test("the wheel zooms, a drag pans, and the app's button resets", async ({
    page,
}) => {
    const stage = await openExample(page, "zoom-pan-brush");
    const root = part(stage, "root");
    const period = stage.getByTestId("period");
    const reset = stage.getByRole("button", { name: "Reset zoom" });
    await expect(period).toHaveText("Showing all of 2025");
    await expect(reset).toBeDisabled();
    const plot = stage.locator(PLOT);
    const middle = await pointIn(plot);
    await page.mouse.move(middle.x, middle.y);
    await page.mouse.wheel(0, -600);
    await expect(root).toHaveAttribute("data-zoomed", "");
    await expect(period).toHaveText(/^Showing .+ to .+$/);
    const zoomed = await period.textContent();
    await drag(page, middle, await pointIn(plot, 0.3, 0.5));
    await expect(period).not.toHaveText(zoomed ?? "");
    await expect(part(stage, "brush")).toHaveCount(0);
    await reset.click();
    await expect(root).not.toHaveAttribute("data-zoomed");
    await expect(period).toHaveText("Showing all of 2025");
});

test("a drag brushes when the app says so, and the button zooms to the brush", async ({
    page,
}) => {
    const stage = await openExample(page, "zoom-pan-brush");
    const plot = stage.locator(PLOT);
    const period = stage.getByTestId("period");
    const zoom = stage.getByRole("button", { name: "Zoom to brush" });
    await expect(zoom).toBeDisabled();
    await stage.getByText("Drag brushes").click();
    await drag(
        page,
        await pointIn(plot, 0.4, 0.4),
        await pointIn(plot, 0.6, 0.6),
    );
    await expect(part(stage, "brush")).toBeVisible();
    await expect(period).toHaveText(/^Brushed: .+ to .+$/);
    await expect(zoom).toBeEnabled();
    await zoom.click();
    await expect(part(stage, "root")).toHaveAttribute("data-zoomed", "");
    await expect(part(stage, "brush")).toHaveCount(0);
    await expect(period).toHaveText(/^Showing .+ to .+$/);
});

test("the brush's handles are sliders the keyboard moves, in the app's words", async ({
    page,
}) => {
    const stage = await openExample(page, "zoom-pan-brush");
    const plot = stage.locator(PLOT);
    await stage.getByText("Drag brushes").click();
    await drag(
        page,
        await pointIn(plot, 0.4, 0.4),
        await pointIn(plot, 0.6, 0.6),
    );
    const first = stage.getByRole("slider", {
        name: "Brushed period, first day",
    });
    const last = stage.getByRole("slider", {
        name: "Brushed period, last day",
    });
    await expect(first).toHaveCount(1);
    await expect(last).toHaveCount(1);
    await expect(first).toHaveAttribute(
        "aria-valuetext",
        /[A-Z][a-z]{2} \d{1,2}, 2025/,
    );
    const before = await first.getAttribute("aria-valuenow");
    await first.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(first).not.toHaveAttribute("aria-valuenow", before ?? "");
    await expect(stage.getByTestId("period")).toHaveText(/^Brushed: /);
});

test("the brushed period drags to move it, and its keys move it too", async ({
    page,
}) => {
    const stage = await openExample(page, "zoom-pan-brush");
    const plot = stage.locator(PLOT);
    const period = stage.getByTestId("period");
    await stage.getByText("Drag brushes").click();
    await drag(
        page,
        await pointIn(plot, 0.3, 0.4),
        await pointIn(plot, 0.5, 0.6),
    );
    const body = stage.getByRole("slider", {
        name: "Brushed period",
        exact: true,
    });
    await expect(body).toHaveAttribute(
        "aria-valuetext",
        /^[A-Z][a-z]{2} \d{1,2}, 2025 to [A-Z][a-z]{2} \d{1,2}, 2025$/,
    );
    const brushed = await period.textContent();
    const widthOf = async () =>
        Number(await part(stage, "brush").getAttribute("width"));
    const width = await widthOf();
    // a press inside the period moves it: no new brush is drawn there
    await drag(page, await pointIn(body), await pointIn(plot, 0.6, 0.5));
    await expect(period).not.toHaveText(brushed ?? "");
    expect(await widthOf()).toBeCloseTo(width, 0);
    const moved = await body.getAttribute("aria-valuenow");
    await body.focus();
    await page.keyboard.press("Home");
    await expect(body).not.toHaveAttribute("aria-valuenow", moved ?? "");
    await expect(body).toHaveAttribute(
        "aria-valuenow",
        (await body.getAttribute("aria-valuemin")) ?? "",
    );
    expect(await widthOf()).toBeCloseTo(width, 0);
});
