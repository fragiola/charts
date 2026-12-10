// From Pivot Table (fragiola/pivot-table, examples/shared/e2e/helpers.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import AxeBuilder from "@axe-core/playwright";
import {
    expect,
    type Frame,
    type FrameLocator,
    type Locator,
    type Page,
    test,
} from "@playwright/test";
import { examplesApp, listExampleSlugs } from "../scripts/examples-lib.ts";
import { THEMES, type ThemeName } from "../src/themes/themes.ts";
import { embedBase, frameworkOf, skipOrFail } from "./available.ts";

// The examples run in a framework's embed app, addressed by its directory URL (`…/?id=`, §5.1 of
// the site export contract), alone on the page: the stage is the page's own `data-testid="stage"`,
// and the site's Reset (which reloads the iframe) is a reload.
//
// Every framework runs these specs (config.ts). They reach the examples only through what every
// adapter reproduces: `data-charts-part`, the series and state attributes (`data-series-id`,
// `data-hidden`, `data-hovered`, `data-selected`, `data-zoomed`, …), roles and accessible names,
// and test ids the example sets itself; never a class name or a framework detail.

/** The framework under test, set by the app's playwright.config.ts. */
export const FRAMEWORK = frameworkOf(process.env.EXAMPLES_FRAMEWORK);
/** Where the e2e server mounts its embed (serve.ts). */
export const EMBED_BASE = embedBase(FRAMEWORK);
const AVAILABLE = listExampleSlugs(examplesApp(FRAMEWORK));
/** The framework's examples: a spec loops over these, never over a fixed list. */
export const EXAMPLES = AVAILABLE.map((slug) => ({ slug }));
export { THEMES };

/** The root of a chart, and its plot: the `svg` that takes the pointer and the keyboard. */
export const ROOT = '[data-charts-part="root"]';
export const PLOT = '[data-charts-part="plot"]';

type Scope = Page | FrameLocator | Locator;

/**
 * Skips the running test (or, at the top of a spec file, the whole file) when the framework has
 * not every one of these examples: a framework may ship a subset of them. A complete framework
 * fails instead.
 */
export function requireExamples(...slugs: string[]) {
    const reason = skipOrFail(FRAMEWORK, AVAILABLE, slugs);
    test.skip(reason !== undefined, reason);
}

/**
 * A chart is drawn once the engine has measured its plot: an axis has ticks, or, in a chart with
 * no axis part (a sparkline), a line has a shape.
 */
async function drawn(scope: Scope) {
    await expect(scope.locator(ROOT).first()).toBeVisible();
    await expect(
        scope
            .locator(
                '[data-charts-part="axis-tick"], [data-charts-part="line"]',
            )
            .first(),
    ).toBeVisible();
}

/** Opens an example in a theme and waits for its chart to be drawn. */
export async function openExample(
    page: Page,
    slug: string,
    options: { theme?: ThemeName } = {},
) {
    requireExamples(slug);
    const params = new URLSearchParams({ id: slug });
    if (options.theme) params.set("theme", options.theme);
    await page.goto(`./?${params}`);
    const stage = page.getByTestId("stage");
    if (options.theme) {
        await expect(page.locator("body")).toHaveAttribute(
            "data-example-theme",
            options.theme,
        );
    }
    await drawn(stage);
    return stage;
}

/** Opens an example as fragiola.com shows it: in an iframe of a same-origin page (serve.ts). */
export async function openHosted(
    page: Page,
    query: { id: string; theme?: string },
): Promise<FrameLocator> {
    requireExamples(query.id);
    await page.goto(`/host.html?${new URLSearchParams(query)}`);
    const frame = page.frameLocator('[data-testid="frame"]');
    await drawn(frame);
    return frame;
}

/** The site's Reset: it reloads the example's frame. */
export async function reset(page: Page) {
    await page.reload();
    await drawn(page.getByTestId("stage"));
}

/** Collects console errors and uncaught exceptions for the page's lifetime. */
export function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(String(error)));
    return errors;
}

/** Every element of a part: `part(scope, "bar")`, or narrowed by attributes. */
export function part(
    scope: Scope,
    name: string,
    attributes: Record<string, string | number> = {},
): Locator {
    const more = Object.entries(attributes)
        .map(([key, value]) => `[${key}="${value}"]`)
        .join("");
    return scope.locator(`[data-charts-part="${name}"]${more}`);
}

/** A computed style property of a locator's element. */
export function styleOf(
    locator: Locator,
    property: keyof CSSStyleDeclaration & string,
): Promise<string> {
    return locator.evaluate(
        (element, name) => String(getComputedStyle(element)[name as never]),
        property,
    );
}

/** What axe finds in the example of a page: each violation's id and its first targets. */
export async function axeViolations(page: Page): Promise<string[]> {
    const results = await new AxeBuilder({ page })
        .include('[data-testid="example-root"]')
        .analyze();
    return results.violations.map(
        (violation) =>
            `${violation.id}: ${violation.nodes
                .slice(0, 3)
                .map((node) => node.target.join(" "))
                .join(", ")}`,
    );
}

/** A point in a locator's box, at fractions of its width and height. */
export async function pointIn(locator: Locator, x = 0.5, y = 0.5) {
    const box = await locator.boundingBox();
    if (!box) throw new Error("no bounding box");
    return { x: box.x + box.width * x, y: box.y + box.height * y };
}

/** Moves the mouse over a chart's plot, at fractions of its box. */
export async function hoverPlot(page: Page, scope: Scope, x = 0.5, y = 0.5) {
    const point = await pointIn(scope.locator(PLOT).first(), x, y);
    // two moves: the engine reads a pointer move, not an arrival
    await page.mouse.move(point.x - 4, point.y - 4);
    await page.mouse.move(point.x, point.y, { steps: 3 });
    return point;
}

/**
 * Waits until a page (or a frame) has painted twice: every event queued before it has been
 * handled and its render committed. A negative check runs after it, never after a fixed delay.
 */
export async function settled(target: Page | Frame) {
    await target.evaluate(
        () =>
            new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(() => resolve()),
                ),
            ),
    );
}

/** The frame of a hosted example (`openHosted`'s iframe). */
export function hostedFrame(page: Page): Frame {
    const frame = page.frames().find((one) => one !== page.mainFrame());
    if (!frame) throw new Error("no hosted frame");
    return frame;
}

/** How many pixels of a chart's canvas are painted (any alpha). */
export function paintedPixels(scope: Scope): Promise<number> {
    return scope
        .locator('canvas[data-charts-part="canvas"]')
        .first()
        .evaluate((element) => {
            const canvas = element as HTMLCanvasElement;
            const context = canvas.getContext("2d");
            if (!context) return 0;
            const { data } = context.getImageData(
                0,
                0,
                canvas.width,
                canvas.height,
            );
            let painted = 0;
            for (let i = 3; i < data.length; i += 4) {
                if (data[i] !== 0) painted++;
            }
            return painted;
        });
}

/** The colour of a canvas' first painted pixel, as `r,g,b` (empty while nothing is painted). */
export function paintedColor(scope: Scope): Promise<string> {
    return scope
        .locator('canvas[data-charts-part="canvas"]')
        .first()
        .evaluate((element) => {
            const canvas = element as HTMLCanvasElement;
            const context = canvas.getContext("2d");
            if (!context) return "";
            const { data } = context.getImageData(
                0,
                0,
                canvas.width,
                canvas.height,
            );
            for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] === 255) {
                    return `${data[i]},${data[i + 1]},${data[i + 2]}`;
                }
            }
            return "";
        });
}

/**
 * How many pixels of an element are coloured on screen (their channels differ: neither the
 * page's neutrals nor its text). Read from a screenshot decoded by the page's own browser, so it
 * sees what a WebGL context or a worker's canvas composited, which their 2D context cannot say.
 */
export async function colouredPixels(
    page: Page,
    target: Locator,
): Promise<number> {
    const png = await target.screenshot({ animations: "disabled" });
    return page.evaluate(async (base64) => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(
            new Blob([bytes], { type: "image/png" }),
        );
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext(
            "2d",
        ) as OffscreenCanvasRenderingContext2D;
        context.drawImage(bitmap, 0, 0);
        const { data } = context.getImageData(
            0,
            0,
            bitmap.width,
            bitmap.height,
        );
        let coloured = 0;
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i] as number;
            const g = data[i + 1] as number;
            const b = data[i + 2] as number;
            if (Math.max(r, g, b) - Math.min(r, g, b) > 48) coloured++;
        }
        return coloured;
    }, png.toString("base64"));
}
