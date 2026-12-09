import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createChartModel } from "../packages/core/src/model/create-chart-model.ts";
import {
    EXAMPLES,
    expectedPage,
    renderPage,
    SAMPLE,
} from "../scripts/generate-command-docs.ts";

const page = readFileSync(
    join(import.meta.dirname, "..", "site/docs/api/commands.mdx"),
    "utf8",
);
const commands = createChartModel(SAMPLE).get("commands");

// The page is written from the registry (`pnpm generate:commands`); `pnpm check:commands` fails
// on a stale one.
describe("the command reference page", () => {
    it("is the page the registry generates", () => {
        expect(page).toBe(expectedPage());
    });

    it("has a section and an example for every command, and no other example", () => {
        expect(Object.keys(EXAMPLES).sort()).toEqual(
            commands.map((command) => command.name).sort(),
        );
        for (const { name } of commands) {
            expect(page).toContain(`\n### \`${name}\`\n`);
        }
    });

    it("shows only examples the sample chart accepts", () => {
        const model = createChartModel(SAMPLE);
        for (const [command, payload] of Object.entries(EXAMPLES)) {
            const result = model.check(command as never, payload as never);
            expect(result.ok, command).toBe(true);
        }
    });

    it("changes when a command's description does", () => {
        const [first, ...rest] = commands;
        if (first === undefined) throw new Error("no command");
        const changed = renderPage([
            { ...first, description: "Another description." },
            ...rest,
        ]);
        expect(changed).not.toBe(page);
        expect(changed).toContain("Another description.");
    });
});
