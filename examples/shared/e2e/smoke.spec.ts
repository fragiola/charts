// From Pivot Table (fragiola/pivot-table, examples/shared/e2e/smoke.spec.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { expect, test } from "@playwright/test";
import {
    axeViolations,
    collectErrors,
    EXAMPLES,
    openExample,
    PLOT,
    reset,
    THEMES,
} from "./helpers";

// Every example mounts, logs no error and has no axe violation, in every theme (there are five),
// and comes back after the site's Reset; a new example folder is covered without touching this
// file.

for (const example of EXAMPLES) {
    for (const theme of THEMES) {
        test(`${example.slug} renders in ${theme.name}, axe clean`, async ({
            page,
        }) => {
            const errors = collectErrors(page);
            const stage = await openExample(page, example.slug, {
                theme: theme.name,
            });
            // the plot is named and described as a chart (both the app's words), and is the
            // chart's one tab stop
            const plot = stage.locator(PLOT).first();
            await expect(plot).toHaveAccessibleName(/.+/);
            await expect(plot).toHaveAttribute("aria-roledescription", /.+/);
            await expect(plot).toHaveAttribute("tabindex", "0");
            expect(await axeViolations(page)).toEqual([]);
            // the site's Reset reloads the frame: the example must come back
            await reset(page);
            expect(errors).toEqual([]);
        });
    }
}
