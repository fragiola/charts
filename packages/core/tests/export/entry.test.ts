// The export entry is opt-in (AGENTS.md rule 8): nothing the main entry or a painter's entry
// imports, directly or through another module, is under src/export/ or is the export entry.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { reachedFrom, SRC } from "../fixtures/import-graph.ts";

const isExport = (file: string) =>
    file.startsWith("export/") || file === "export.ts";

describe("the export entry", () => {
    it("is not reached from the main entry", () => {
        const reached = reachedFrom("index.ts");
        expect(reached.length).toBeGreaterThan(20);
        expect(reached.filter(isExport)).toEqual([]);
    });

    it("is not reached from another opt-in entry", () => {
        for (const entry of [
            "canvas.ts",
            "webgl.ts",
            "worker.ts",
            "format.ts",
        ]) {
            expect(reachedFrom(entry).filter(isExport)).toEqual([]);
        }
    });

    it("reaches its three exports and no painter", () => {
        const reached = reachedFrom("export.ts");
        expect(reached).toEqual(
            expect.arrayContaining([
                "export/export-svg.ts",
                "export/export-png.ts",
                "export/export-csv.ts",
                "table/chart-data-table.ts",
            ]),
        );
        expect(
            reached.filter((file) =>
                /^(canvas|webgl|worker|format)\//.test(file),
            ),
        ).toEqual([]);
    });

    it("reads the page through the root's own document and window", () => {
        for (const file of ["export/export-svg.ts", "export/export-png.ts"]) {
            const source = readFileSync(join(SRC, file), "utf8");
            expect(source).toContain("root.ownerDocument");
            expect(source).toMatch(/\.defaultView/);
        }
    });
});
