// The adapter's format entry is opt-in, like the core's: nothing the main entry or a painter
// entry reaches imports `@fragiola/charts/format`, and the entry is the core's, whole.
import { readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import * as core from "@fragiola/charts/format";
import { describe, expect, it } from "vitest";
import * as adapter from "../src/format.ts";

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
    visit(entry);
    return seen;
}

describe("the adapter's format entry", () => {
    it("is reached from neither the main entry nor a painter's", () => {
        for (const entry of [
            "index.ts",
            "canvas.ts",
            "webgl.ts",
            "worker.ts",
        ]) {
            const files = reached(join(src, entry));
            expect(
                [...files.keys()].filter(
                    (file) =>
                        file.endsWith("/src/format.ts") ||
                        file.includes("/src/format/"),
                ),
            ).toEqual([]);
            expect(
                [...files.entries()]
                    .filter(([, source]) =>
                        source.includes('"@fragiola/charts/format"'),
                    )
                    .map(([file]) => file),
            ).toEqual([]);
        }
    });

    it("is the core's format entry, and the part that renders it", () => {
        expect(Object.keys(adapter).sort()).toEqual(
            [...Object.keys(core), "ChartAxisTickLabels", "chartFormat"].sort(),
        );
        expect(adapter.formatNumberTicks).toBe(core.formatNumberTicks);
        expect(
            adapter.formatNumberTicks([0, 0.5], { locale: "en-US" }),
        ).toEqual(["0.0", "0.5"]);
    });
});
