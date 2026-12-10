// The opt-in entries, as packages/react's entry tests and packages/vue's check them: nothing the
// main entry reaches imports a painter or the formats (`@fragiola/charts/<subpath>` or the
// adapter's folder), each painter entry reaches no later one and the main entry only by its
// package name (an ng-packagr secondary entry), and the format entry is the core's, whole, with
// what renders it.
import { readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import * as coreExport from "@fragiola/charts/export";
import * as core from "@fragiola/charts/format";
import { describe, expect, it } from "vitest";
import * as exported from "../src/export.ts";
import * as format from "../src/format.ts";

const src = join(import.meta.dirname, "..", "src");

function reached(entry: string): Map<string, string> {
    const seen = new Map<string, string>();
    const visit = (file: string) => {
        if (seen.has(file)) return;
        const source = readFileSync(file, "utf8");
        seen.set(file, source);
        for (const match of source.matchAll(
            /(?:from|import)\s*\(?\s*"(\.{1,2}\/[^"]+)"/g,
        )) {
            visit(normalize(join(dirname(file), match[1] as string)));
        }
    };
    visit(join(src, entry));
    return seen;
}

/** The files of `entry`'s graph in a subpath's folder or entry, and those importing its core entry. */
function reaches(entry: string, subpath: string): string[] {
    const files = reached(entry);
    return [
        ...[...files.keys()]
            .map((file) => file.slice(src.length + 1))
            .filter(
                (path) =>
                    path.startsWith(`${subpath}/`) || path === `${subpath}.ts`,
            ),
        ...[...files.entries()]
            .filter(([, source]) =>
                source.includes(`"@fragiola/charts/${subpath}"`),
            )
            .map(([file]) => file),
    ];
}

describe("the adapter's opt-in entries", () => {
    it("the main entry reaches no painter and no format", () => {
        expect(reached("index.ts").size).toBeGreaterThan(20);
        for (const subpath of [
            "canvas",
            "webgl",
            "worker",
            "format",
            "export",
        ]) {
            expect(reaches("index.ts", subpath), subpath).toEqual([]);
        }
    });

    it("a painter entry reaches no later one, and none reaches the formats", () => {
        const later: Record<string, readonly string[]> = {
            "canvas.ts": ["webgl", "worker", "format", "export"],
            "webgl.ts": ["worker", "format", "export"],
            "worker.ts": ["format", "export"],
            "format.ts": ["export"],
        };
        for (const [entry, subpaths] of Object.entries(later)) {
            for (const subpath of subpaths) {
                expect(reaches(entry, subpath), `${entry} ${subpath}`).toEqual(
                    [],
                );
            }
        }
    });

    it("an opt-in entry reaches the main entry by the package's name, never by a path", () => {
        for (const entry of [
            "canvas.ts",
            "webgl.ts",
            "worker.ts",
            "format.ts",
            "export.ts",
        ]) {
            const files = [...reached(entry).keys()].map((file) =>
                file.slice(src.length + 1),
            );
            const subpath = entry.replace(/\.ts$/, "");
            expect(
                files.filter(
                    (path) => path !== entry && !path.startsWith(`${subpath}/`),
                ),
                entry,
            ).toEqual([]);
        }
    });

    it("each painter entry renders its part from the core's painter", () => {
        for (const subpath of ["canvas", "webgl", "worker"]) {
            expect(
                [...reached(`${subpath}.ts`).values()].some((source) =>
                    source.includes(`"@fragiola/charts/${subpath}"`),
                ),
                subpath,
            ).toBe(true);
        }
    });

    it("the format entry is the core's format entry, and what renders it", () => {
        expect(Object.keys(format).sort()).toEqual(
            [...Object.keys(core), "ChartAxisTickLabels", "chartFormat"].sort(),
        );
        expect(format.formatNumberTicks).toBe(core.formatNumberTicks);
    });

    it("the export entry is the core's export entry, and the injection function that binds it", () => {
        expect(Object.keys(exported).sort()).toEqual(
            [...Object.keys(coreExport), "injectChartExport"].sort(),
        );
        expect(exported.exportCsv).toBe(coreExport.exportCsv);
    });
});
