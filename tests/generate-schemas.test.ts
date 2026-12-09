import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createChartModel } from "../packages/core/src/model/create-chart-model.ts";
import { chartSchema } from "../packages/core/src/schema/chart-schema.ts";
import { schemaFiles } from "../scripts/generate-schemas.ts";

const root = join(import.meta.dirname, "..");
const read = (path: string): unknown =>
    JSON.parse(readFileSync(join(root, path), "utf8"));

// `pnpm check:schemas` fails on a stale file; these say what the files are.
describe("the published schema files", () => {
    it("are the files the package exports", () => {
        const manifest = read("packages/core/package.json") as {
            exports: Record<string, unknown>;
            publishConfig: { exports: Record<string, unknown> };
            files: string[];
        };
        for (const path of schemaFiles().keys()) {
            const target = `./${path.slice("packages/core/".length)}`;
            expect(manifest.exports[target]).toBe(target);
            expect(manifest.publishConfig.exports[target]).toBe(target);
        }
        expect(manifest.files).toContain("schema");
    });

    it("chart.json is the document schema constant", () => {
        expect(read("packages/core/schema/chart.json")).toEqual(chartSchema);
    });

    it("commands.json is what the model lists, command by command", () => {
        const model = createChartModel({ version: 1, axes: [], series: [] });
        const listed = JSON.parse(JSON.stringify(model.get("commands")));
        expect(read("packages/core/schema/commands.json")).toEqual(listed);
        expect(listed.length).toBeGreaterThan(0);
        for (const command of listed) {
            expect(Object.keys(command).sort()).toEqual([
                "description",
                "name",
                "payloadSchema",
                "resultSchema",
            ]);
        }
    });
});
