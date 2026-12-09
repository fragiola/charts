import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { SCENARIOS } from "../apps/playground/src/scenarios/scenarios.ts";
import { validateChart } from "../packages/core/src/model/validate-chart.ts";
import type { JsonSchema } from "../packages/core/src/schema/json-schema.ts";
import { validateSchema } from "../packages/core/src/schema/validate-schema.ts";

/** The schema file the package publishes (`@fragiola/charts/schema/chart.json`), as an app reads it. */
const published = JSON.parse(
    readFileSync(
        join(import.meta.dirname, "..", "packages/core/schema/chart.json"),
        "utf8",
    ),
) as JsonSchema;

// A scenario's module exports the documents its page mounts (`DOCUMENTS`, apps/playground/src/
// scenarios/scenarios.ts). The published schema is checked with the library's own validator: the
// repository has no JSON Schema dependency.
describe("the playground's documents", () => {
    beforeAll(() => {
        // a scenario may read its query string when its module loads
        vi.stubGlobal("window", { location: { search: "" } });
        return () => vi.unstubAllGlobals();
    });

    it.each(SCENARIOS.map((scenario) => [scenario.id, scenario] as const))(
        "%s: the published schema validates every document",
        async (_id, scenario) => {
            const { DOCUMENTS } = await scenario.load();
            expect(Array.isArray(DOCUMENTS)).toBe(true);
            // only a harness page mounts no chart
            if (!scenario.hidden) expect(DOCUMENTS.length).toBeGreaterThan(0);
            for (const document of DOCUMENTS) {
                // as the file would be read: through JSON
                const json: unknown = JSON.parse(JSON.stringify(document));
                expect(validateSchema(published, json)).toEqual([]);
                expect(validateChart(json)).toEqual([]);
            }
        },
    );

    it("refuses a document the schema does not describe", () => {
        expect(
            validateSchema(published, { version: 2, axes: [], series: [] }),
        ).not.toEqual([]);
        expect(
            validateSchema(published, { version: 1, axes: [{}], series: [] }),
        ).not.toEqual([]);
    });
});
