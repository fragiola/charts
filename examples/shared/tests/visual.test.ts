import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
    screenshotName,
    screenshotsDir,
    VISUAL_CATEGORIES,
    VISUAL_EXAMPLES,
} from "../e2e/visual-examples.ts";
import { existingApps, loadExamples } from "../scripts/examples-lib.ts";
import { playwrightImage } from "../scripts/visual.ts";
import { THEMES } from "../src/themes/themes.ts";

// The visual layer's list and images are kept by hand: this keeps them in step with the gallery.

describe("the visual layer", () => {
    it("covers every basics and styling example, and nothing else", async () => {
        for (const app of existingApps()) {
            const recipes = (await loadExamples(app))
                .filter((example) =>
                    (VISUAL_CATEGORIES as readonly string[]).includes(
                        example.meta.category,
                    ),
                )
                .map((example) => example.slug)
                .sort();
            expect(recipes, app.framework).toEqual([...VISUAL_EXAMPLES]);
        }
    });

    it("has a golden screenshot of each one in every theme, and no stray image", () => {
        for (const app of existingApps()) {
            const dir = screenshotsDir(app.framework);
            const expected = [
                ...VISUAL_EXAMPLES.flatMap((slug) =>
                    THEMES.map((theme) => screenshotName(slug, theme.name)),
                ),
                screenshotName("custom-render", "light-tooltip"),
                screenshotName("custom-tooltip", "light-tooltip"),
            ].sort();
            expect(existsSync(dir), dir).toBe(true);
            expect(readdirSync(dir).sort(), app.framework).toEqual(expected);
        }
    });

    it("runs in the image of CI's E2E jobs (scripts/visual.ts)", () => {
        const root = join(import.meta.dirname, "../../..");
        const workflow = readFileSync(
            join(root, ".github/workflows/ci.yml"),
            "utf8",
        );
        for (const app of existingApps()) {
            const image = playwrightImage(
                readFileSync(
                    join(root, "examples", app.framework, "package.json"),
                    "utf8",
                ),
            );
            expect(workflow, app.framework).toContain(`image: ${image}`);
        }
        expect(() => playwrightImage("{}")).toThrow();
    });
});
