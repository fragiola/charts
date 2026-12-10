// Which examples the visual layer screenshots: the basics and the styling recipes, the charts a
// reader copies for their look. Free of Playwright, so the unit tests check it against the
// metadata and the committed images (tests/visual.test.ts).

import { join } from "node:path";

/** The categories whose examples have golden screenshots, in every theme. */
export const VISUAL_CATEGORIES = ["basics", "styling"] as const;

/** Their examples, by slug. A new basics or styling example is added here with its images. */
export const VISUAL_EXAMPLES = [
    "annotations",
    "area",
    "basic-line",
    "bubble",
    "bullet",
    "bump",
    "composed-line",
    "custom-legend",
    "custom-render",
    "custom-tooltip",
    "dumbbell",
    "empty-state",
    "error-bars",
    "grouped-bars",
    "horizontal-area",
    "horizontal-bars",
    "lollipop",
    "mixed-axes",
    "range-area",
    "range-bars",
    "scatter",
    "sparkline",
    "stacked-area",
    "stacked-bars",
    "streamgraph",
    "time-bars",
    "time-lines",
    "waterfall",
] as const;

/** Where a framework's golden screenshots live: `e2e/screenshots/<framework>/<slug>-<theme>.png`. */
export function screenshotsDir(framework: string): string {
    return join(import.meta.dirname, "screenshots", framework);
}

export function screenshotName(slug: string, theme: string): string {
    return `${slug}-${theme}.png`;
}
