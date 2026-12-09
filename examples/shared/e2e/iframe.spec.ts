// From Pivot Table (fragiola/pivot-table, examples/shared/e2e/iframe.spec.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { expect, type Page, test } from "@playwright/test";
import {
    collectErrors,
    EXAMPLES,
    hostedFrame,
    openHosted,
    part,
    settled,
    styleOf,
} from "./helpers";

// The examples as fragiola.com shows them: in an iframe of a same-origin page (e2e/serve.ts,
// /host.html), talking to it with the site export's messages (contract v1.9, §5.2).

interface Message {
    type: string;
    id?: string;
    height?: number;
}

const messages = (page: Page) =>
    page.evaluate(
        () => (window as unknown as { messages: Message[] }).messages,
    );

const resizes = async (page: Page) =>
    (await messages(page)).filter(
        (message) => message.type === "fragiola:example:resize",
    );

test("the embed says ready once, and reports a flow example's height", async ({
    page,
}) => {
    const frame = await openHosted(page, {
        id: "accessible-line",
        theme: "dark",
    });
    await expect
        .poll(() => messages(page))
        .toContainEqual({
            type: "fragiola:example:ready",
            id: "accessible-line",
        });
    await expect(page.getByTestId("frame")).toHaveCSS("opacity", "1");
    await expect
        .poll(async () =>
            (await resizes(page)).some((message) => (message.height ?? 0) > 0),
        )
        .toBe(true);
    // the data table opened makes the content taller: a new height goes out
    const before = (await resizes(page)).length;
    await frame.getByRole("button", { name: "Show data table" }).click();
    await expect
        .poll(async () => (await resizes(page)).length)
        .toBeGreaterThan(before);
    const ready = (await messages(page)).filter(
        (message) => message.type === "fragiola:example:ready",
    );
    expect(ready).toHaveLength(1);
});

test("the theme is applied before the first paint, and follows the site's message", async ({
    page,
}) => {
    const frame = await openHosted(page, { id: "basic-line", theme: "light" });
    const body = frame.locator("body");
    const html = frame.locator("html");
    await expect(body).toHaveAttribute("data-example-theme", "light");
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(html).toHaveCSS("color-scheme", "light");
    const floor = () => styleOf(part(frame, "root").first(), "backgroundColor");
    const before = await floor();

    const send = (theme: string) =>
        page.evaluate((theme) => {
            document
                .querySelector("iframe")
                ?.contentWindow?.postMessage(
                    { type: "fragiola:example:theme", theme },
                    location.origin,
                );
        }, theme);
    await send("dark");
    await expect(body).toHaveAttribute("data-example-theme", "dark");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).toHaveCSS("color-scheme", "dark");
    await expect.poll(floor).not.toBe(before);

    // an unknown theme is ignored
    await send("nope");
    await settled(hostedFrame(page));
    await expect(body).toHaveAttribute("data-example-theme", "dark");
});

test("a missing or unknown theme falls back to light", async ({ page }) => {
    for (const query of [
        { id: "basic-line" },
        { id: "basic-line", theme: "nope" },
    ]) {
        const frame = await openHosted(page, query);
        await expect(frame.locator("body")).toHaveAttribute(
            "data-example-theme",
            "light",
        );
    }
});

test("an unknown example says so, and is still ready", async ({ page }) => {
    await page.goto("/host.html?id=nope");
    const frame = page.frameLocator('[data-testid="frame"]');
    await expect(frame.getByRole("alert")).toHaveText('Unknown example "nope"');
    await expect
        .poll(() => messages(page))
        .toContainEqual({ type: "fragiola:example:ready", id: "nope" });
});

for (const { slug } of EXAMPLES) {
    test(`${slug} runs in a frame`, async ({ page }) => {
        const errors = collectErrors(page);
        await openHosted(page, { id: slug, theme: "dark" });
        await expect
            .poll(() => messages(page))
            .toContainEqual({ type: "fragiola:example:ready", id: slug });
        expect(errors).toEqual([]);
    });
}
