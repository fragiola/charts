import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..");
/**
 * The comparison libraries: only the private perf app may install or import them (AGENTS.md,
 * Provenance: they are read for behaviour and measured against, never a dependency).
 */
const COMPARISON_ONLY = [
    "echarts",
    "echarts-gl",
    "uplot",
    "zrender",
    "recharts",
    "lightweight-charts",
];

function listFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? listFiles(path) : [path];
    });
}

/** The workspaces of a folder (`packages`, `fixtures`), as paths from the root. */
function workspaces(folder: string): string[] {
    return readdirSync(join(root, folder))
        .map((dir) => `${folder}/${dir}`)
        .filter((dir) => existsSync(join(root, dir, "package.json")));
}

const packages = workspaces("packages");
/** Everything but the perf app: the packages, the datasets and the playground. */
const guarded = [...packages, ...workspaces("fixtures"), "apps/playground"];

describe("the comparison libraries", () => {
    it("are in no manifest but the perf app's", () => {
        for (const name of guarded) {
            const manifest = JSON.parse(
                readFileSync(join(root, name, "package.json"), "utf8"),
            ) as Record<string, Record<string, string> | undefined>;
            for (const field of [
                "dependencies",
                "devDependencies",
                "peerDependencies",
            ]) {
                for (const library of COMPARISON_ONLY) {
                    expect(manifest[field]?.[library], `${name} ${field}`).toBe(
                        undefined,
                    );
                }
            }
        }
    });

    it("are imported by no package, dataset or playground source", () => {
        const names = COMPARISON_ONLY.join("|");
        const pattern = new RegExp(
            `from\\s+["'](?:${names})(?:/[^"']*)?["']|import\\(?\\s*["'](?:${names})(?:/[^"']*)?["']`,
        );
        // the rule finds an import when there is one
        expect(pattern.test('import * as echarts from "echarts/core";')).toBe(
            true,
        );
        expect(pattern.test('await import("lightweight-charts")')).toBe(true);
        expect(pattern.test('import "echarts-gl";')).toBe(true);
        expect(pattern.test('import { x } from "echarts-like";')).toBe(false);
        const files = guarded.flatMap((dir) =>
            listFiles(join(root, dir, "src")),
        );
        expect(files.length).toBeGreaterThan(100);
        expect(
            files.filter((file) => pattern.test(readFileSync(file, "utf8"))),
        ).toEqual([]);
    });

    it("are devDependencies of the private perf app only", () => {
        const manifest = JSON.parse(
            readFileSync(join(root, "apps", "perf", "package.json"), "utf8"),
        ) as { private?: boolean; dependencies?: Record<string, string> };
        expect(manifest.private).toBe(true);
        expect(manifest.dependencies ?? {}).toEqual({});
    });
});

describe("the core", () => {
    it("has no runtime dependency, and the adapter only the core and its framework", () => {
        for (const name of packages) {
            const manifest = JSON.parse(
                readFileSync(join(root, name, "package.json"), "utf8"),
            ) as {
                name: string;
                dependencies?: Record<string, string>;
                peerDependencies?: Record<string, string>;
            };
            if (name === "packages/core") {
                expect(manifest.dependencies ?? {}).toEqual({});
                expect(manifest.peerDependencies ?? {}).toEqual({});
            } else {
                expect(manifest.dependencies).toEqual({
                    "@fragiola/charts": "workspace:*",
                });
            }
        }
    });
});
