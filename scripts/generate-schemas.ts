// Writes the JSON Schemas the core package publishes as data, from its constants, so an app, a
// server or an assistant reads them without running the library:
//
// - packages/core/schema/chart.json      the chart document (`version: 1`): `chartSchema`
// - packages/core/schema/commands.json   every command as `model.get("commands")` lists it: its
//                                        name, description, payload schema and result schema
//
// With `--check`, fails instead when a committed file differs (`pnpm check` runs it).
//
//   node scripts/generate-schemas.ts [--check]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createChartModel } from "../packages/core/src/model/create-chart-model.ts";
import { chartSchema } from "../packages/core/src/schema/chart-schema.ts";

const ROOT = join(import.meta.dirname, "..");

/** The published files, by path from the repository's root. */
export function schemaFiles(): ReadonlyMap<string, string> {
    const commands = createChartModel({ version: 1, axes: [], series: [] }).get(
        "commands",
    );
    const json = (value: unknown) => `${JSON.stringify(value, null, 4)}\n`;
    return new Map([
        ["packages/core/schema/chart.json", json(chartSchema)],
        ["packages/core/schema/commands.json", json(commands)],
    ]);
}

function main(check: boolean): void {
    const stale: string[] = [];
    for (const [path, expected] of schemaFiles()) {
        const file = join(ROOT, path);
        const actual = existsSync(file)
            ? readFileSync(file, "utf8")
            : undefined;
        if (actual === expected) continue;
        stale.push(path);
        if (!check) {
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, expected);
        }
    }
    if (check && stale.length > 0) {
        console.error(
            `${stale.join(", ")} ${stale.length > 1 ? "are" : "is"} out of date: run \`pnpm generate:schemas\``,
        );
        process.exit(1);
    }
    console.log(
        check
            ? "check:schemas: the published schema files are current"
            : `generate-schemas: ${stale.length > 0 ? `wrote ${stale.join(", ")}` : "nothing to write"}`,
    );
}

// only when run, not when a test imports it
if (import.meta.main) {
    main(process.argv.includes("--check"));
}
