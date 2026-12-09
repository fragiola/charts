// The format entry is opt-in (AGENTS.md rule 8): nothing the main entry imports, directly or
// through another module, is under src/format/ or is the format entry itself; and the entry
// brings no runtime module of the main entry with it (types only).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { reachedFrom, SRC } from "../fixtures/import-graph.ts";

describe("the format entry", () => {
    it("is not reached from the main entry", () => {
        const reached = reachedFrom("index.ts");
        expect(reached.length).toBeGreaterThan(20);
        expect(
            reached.filter(
                (file) => file.startsWith("format/") || file === "format.ts",
            ),
        ).toEqual([]);
    });

    it("is not reached from a painter's entry either", () => {
        for (const entry of ["canvas.ts", "webgl.ts", "worker.ts"]) {
            expect(
                reachedFrom(entry).filter((file) => file.startsWith("format")),
            ).toEqual([]);
        }
    });

    it("reaches its formats, and takes only types from the rest of the core", () => {
        const reached = reachedFrom("format.ts");
        expect(reached).toEqual(
            expect.arrayContaining([
                "format/format-number-ticks.ts",
                "format/format-time-ticks.ts",
                "format/format-number.ts",
                "format/format-date.ts",
                "format/format-axis-ticks.ts",
                "format/intl-formatters.ts",
            ]),
        );
        for (const file of reached) {
            if (!file.startsWith("format")) continue;
            const source = readFileSync(join(SRC, file), "utf8");
            const outside = [
                ...source.matchAll(
                    /^import (type )?[^;]*?from "\.\.\/[^"]+"/gm,
                ),
            ];
            expect(outside.filter((match) => match[1] === undefined)).toEqual(
                [],
            );
        }
    });
});
