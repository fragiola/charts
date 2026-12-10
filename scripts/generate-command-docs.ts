// Writes site/docs/api/commands.mdx from the command catalogue, so the reference cannot drift
// from the code: each command's description, its payload and result fields (from its JSON
// Schemas), and an example as code and as JSON. With `--check`, fails instead when the committed
// page differs (`pnpm check` runs it). Shaped like Pivot Table's generator (fragiola/pivot-table,
// packages/core/scripts/generate-command-docs.ts), same author and licence.
//
// It reads the sources (Node runs them as they are). Every example is dispatched on a sample
// chart with its data (an hour's reading per point): one the model refuses fails the script, so
// the page never shows a payload that does not work.
//
//   node scripts/generate-command-docs.ts [--check]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createChartData } from "../packages/core/src/data/create-chart-data.ts";
import { createChartModel } from "../packages/core/src/model/create-chart-model.ts";

interface Schema {
    readonly type?: string;
    readonly description?: string;
    readonly properties?: { readonly [key: string]: Schema };
    readonly required?: readonly string[];
    readonly enum?: readonly unknown[];
    readonly const?: unknown;
    readonly items?: Schema | false;
    readonly prefixItems?: readonly Schema[];
    readonly oneOf?: readonly Schema[];
}

/** A command as `model.get("commands")` lists it. */
export interface CommandInfo {
    readonly name: string;
    readonly description: string;
    readonly payloadSchema: Schema;
    readonly resultSchema: Schema;
}

const ROOT = join(import.meta.dirname, "..");
const OUT = join(ROOT, "site/docs/api/commands.mdx");

/** The sections of the page, and the commands in each (a prefix ends with a dot). */
const GROUPS: readonly [title: string, prefixes: readonly string[]][] = [
    ["The chart, its axes and its series", ["chart.", "axis.", "series."]],
    ["Viewport", ["viewport."]],
    ["Brush", ["brush."]],
    ["Selection and focus", ["selection.", "point.", "points."]],
    ["Navigation", ["focus."]],
    ["Annotations", ["annotation."]],
    ["Batches", ["batch"]],
];

/** The sample chart every example runs on: two days of temperature and rain, zoomed and brushed. */
export const SAMPLE = {
    version: 1,
    axes: [
        {
            id: "time",
            dimension: "x",
            scale: "time",
            extent: [1767225600000, 1767398400000],
        },
        { id: "degrees", dimension: "y", scale: "linear", extent: [-5, 25] },
        { id: "millimetres", dimension: "y", scale: "linear", extent: [0, 12] },
        { id: "unused", dimension: "y", scale: "linear" },
    ],
    series: [
        {
            id: "temperature",
            kind: "line",
            xAxisId: "time",
            yAxisId: "degrees",
        },
        { id: "rain", kind: "bar", xAxisId: "time", yAxisId: "millimetres" },
    ],
    viewport: { time: [1767225600000, 1767312000000] },
    brush: {
        ranges: [{ axisId: "time", range: [1767240000000, 1767261600000] }],
    },
} as const;

/** Every command's example payload (dispatched on the sample). */
export const EXAMPLES: { readonly [command: string]: unknown } = {
    "chart.set": { timeZone: "Europe/Lisbon" },
    "axis.add": { id: "wind", dimension: "y", scale: "linear", nice: true },
    "axis.set": { axisId: "degrees", extent: null, nice: true, tickCount: 5 },
    "axis.remove": { axisId: "unused" },
    "series.add": {
        id: "feels-like",
        kind: "line",
        xAxisId: "time",
        yAxisId: "degrees",
        curve: "monotone",
    },
    "series.set": { seriesId: "temperature", kind: "area", curve: "monotone" },
    "series.move": { seriesId: "rain", index: 0 },
    "series.remove": { seriesId: "rain" },
    "series.hide": { seriesId: "rain" },
    "series.show": { seriesId: "rain" },
    "series.toggle": { seriesId: "rain" },
    "viewport.zoom": {
        axisId: "time",
        domain: [1767240000000, 1767283200000],
    },
    "viewport.pan": { axisId: "time", by: 3600000 },
    "viewport.fit": {
        ranges: [
            { axisId: "time", range: [1767240000000, 1767283200000] },
            { axisId: "degrees", range: [0, 15] },
        ],
    },
    "viewport.reset": { axisId: "time" },
    "viewport.follow": { axisId: "time" },
    "brush.set": {
        ranges: [
            { axisId: "time", range: [1767240000000, 1767261600000] },
            { axisId: "degrees", range: [5, 15] },
        ],
    },
    "brush.clear": {},
    "selection.set": { points: [{ seriesId: "temperature", index: 12 }] },
    "selection.add": { points: [{ seriesId: "rain", index: 3 }] },
    "selection.remove": { points: [{ seriesId: "temperature", index: 12 }] },
    "selection.toggle": { points: [{ seriesId: "rain", index: 3 }] },
    "selection.clear": {},
    "point.focus": { seriesId: "temperature", index: 12 },
    "point.blur": {},
    "series.focus": { seriesId: "rain" },
    "focus.next": {},
    "focus.previous": {},
    "focus.first": {},
    "focus.last": { scope: "all" },
    "focus.page": { to: "next" },
    "focus.across": { to: "next" },
    "focus.in": {},
    "focus.out": {},
    "annotation.add": {
        annotation: {
            id: "freezing",
            kind: "line",
            axisId: "degrees",
            value: 0,
            extent: true,
        },
    },
    "annotation.set": {
        annotation: {
            id: "night",
            kind: "band",
            ranges: [{ axisId: "time", range: [1767225600000, 1767250800000] }],
        },
    },
    "annotation.remove": { annotationId: "night" },
    "points.shift": { seriesId: "temperature", by: -24 },
    batch: {
        commands: [
            { command: "viewport.fit", payload: { to: "brush" } },
            { command: "brush.clear" },
        ],
    },
};

/** What an example needs done first: a move of the focus starts from a focused point. */
const NIGHT = {
    command: "annotation.add",
    payload: {
        annotation: {
            id: "night",
            kind: "band",
            ranges: [{ axisId: "time", range: [1767225600000, 1767247200000] }],
        },
    },
};

export const BEFORE: { readonly [command: string]: object } = {
    "annotation.set": NIGHT,
    "annotation.remove": NIGHT,
    "focus.out": {
        command: "point.focus",
        payload: { seriesId: "temperature", index: 12 },
    },
};

/** The sample chart's model, over its data: a reading an hour for the two days. */
export function sampleModel() {
    const data = createChartData();
    const [start, end] = SAMPLE.axes[0].extent;
    const x = Array.from(
        { length: (end - start) / 3_600_000 + 1 },
        (_, hour) => start + hour * 3_600_000,
    );
    data.set("temperature", {
        x,
        y: x.map((_, hour) => 10 + 8 * Math.sin(hour / 4)),
    });
    data.set("rain", { x, y: x.map((_, hour) => (hour % 7 === 0 ? 3 : 0)) });
    return createChartModel(SAMPLE, { data });
}

/** A short type for a schema: `string`, `integer`, `"x" | "y"`, `[number, number]`, `object[]`, … */
function typeOf(schema: Schema): string {
    if (schema.const !== undefined) return JSON.stringify(schema.const);
    if (schema.enum) {
        return schema.enum.map((value) => JSON.stringify(value)).join(" | ");
    }
    if (schema.oneOf) {
        return [...new Set(schema.oneOf.map(typeOf))].join(" | ");
    }
    if (schema.type === "array") {
        if (schema.prefixItems) {
            return `[${schema.prefixItems.map(typeOf).join(", ")}]`;
        }
        return `${schema.items ? typeOf(schema.items) : "JSON"}[]`;
    }
    return schema.type ?? "JSON";
}

/** What a field is for: its own description, else its first option's or its items'. */
function describe(schema: Schema): string {
    return (
        schema.description ??
        schema.oneOf?.find((option) => option.description)?.description ??
        (schema.items ? schema.items.description : undefined) ??
        ""
    );
}

/** A Markdown table cell: pipes escaped, one line. */
const cell = (text: string) =>
    text.replaceAll("|", "\\|").replace(/\s+/g, " ").trim();

const ENTITIES: { readonly [character: string]: string } = {
    "{": "&#123;",
    "}": "&#125;",
    "<": "&lt;",
    ">": "&gt;",
};

/** MDX reads `{` and `<` in prose as code: outside backticks they are written as entities. */
function prose(text: string): string {
    return text
        .split(/(`[^`]*`)/)
        .map((part) =>
            part.startsWith("`")
                ? part
                : part.replace(
                      /[{}<>]/g,
                      (character) => ENTITIES[character] ?? "",
                  ),
        )
        .join("");
}

/** A schema's fields as table rows (a `oneOf` of objects: each form's, marked by form). */
function fieldRows(schema: Schema, note = ""): string[] {
    if (schema.oneOf && !schema.properties) {
        const forms = schema.oneOf.filter((option) => option.type === "object");
        return forms.flatMap((form, i) =>
            fieldRows(form, forms.length > 1 ? ` (form ${i + 1})` : ""),
        );
    }
    const required = new Set(schema.required ?? []);
    return Object.entries(schema.properties ?? {}).map(
        ([name, field]) =>
            `| \`${name}\` | \`${cell(typeOf(field))}\` | ${required.has(name) ? "yes" : "no"}${note} | ${cell(prose(describe(field)))} |`,
    );
}

function fieldTable(schema: Schema): string {
    const rows = fieldRows(schema);
    if (rows.length === 0) {
        const type = typeOf(schema);
        return type === "object" ? "No fields." : `\`${cell(type)}\``;
    }
    return [
        "| field | type | required | description |",
        "| --- | --- | --- | --- |",
        ...rows,
    ].join("\n");
}

function section(command: CommandInfo): string[] {
    const example = EXAMPLES[command.name];
    return [
        `### \`${command.name}\``,
        "",
        prose(command.description),
        "",
        "**Payload**",
        "",
        fieldTable(command.payloadSchema),
        "",
        "**Result**",
        "",
        fieldTable(command.resultSchema),
        "",
        "```ts",
        `model.run("${command.name}", ${JSON.stringify(example)});`,
        `model.dispatch(${JSON.stringify({ command: command.name, payload: example })});`,
        "```",
        "",
    ];
}

/** Whether a command belongs to a section's prefixes. */
const inGroup = (name: string, prefixes: readonly string[]) =>
    prefixes.some((prefix) =>
        prefix.endsWith(".") ? name.startsWith(prefix) : name === prefix,
    );

/** The page for a catalogue: the commands by section. */
export function renderPage(commands: readonly CommandInfo[]): string {
    const listed = new Set<string>();
    const body = GROUPS.flatMap(([title, prefixes]) => {
        const members = commands.filter((command) =>
            inGroup(command.name, prefixes),
        );
        for (const command of members) listed.add(command.name);
        return members.length === 0
            ? []
            : [`## ${title}`, "", ...members.flatMap(section)];
    });
    const unlisted = commands.filter((command) => !listed.has(command.name));
    if (unlisted.length > 0) {
        throw new Error(
            `no section lists ${unlisted.map((command) => command.name).join(", ")}`,
        );
    }
    return [
        "---",
        "title: Commands",
        "description: Every command of the chart model, generated from its catalogue, with its payload, its result and an example.",
        "---",
        "",
        "{/* Generated by scripts/generate-command-docs.ts: do not edit by hand (pnpm generate:commands). */}",
        "",
        "Every change to a chart's state is a command: `model.run(name, payload)` from code, or",
        "`model.dispatch({ command, payload })` for untrusted JSON (a stored view, a server message, an",
        "assistant's tool call). A command never throws on bad input: it returns `{ ok: true, value }`",
        "or `{ ok: false, error: { code, message, path } }`, where `path` is the JSON Pointer of the",
        "payload field at fault. `model.can(name, payload)` asks whether a command would apply, and",
        "`model.check(name, payload)` returns what `run` would, with the reason when it would not,",
        "without changing anything.",
        "",
        "| code | means |",
        "| --- | --- |",
        "| `unknown_command` | no command has this name |",
        "| `invalid_payload` | the envelope or the payload does not match its JSON Schema (`issues` lists every problem) |",
        "| `not_found` | the payload names a series or an axis the chart does not have |",
        "| `refused` | a rule of the chart forbids it; the message says which |",
        "| `vetoed` | a middleware said no |",
        "| `middleware_error` | a middleware threw, or answered without running the command |",
        "",
        '`model.get("commands")` lists the same commands with these descriptions and their JSON',
        "Schemas, ready to become an assistant's tools. The same list is published as a file,",
        "`@fragiola/charts/schema/commands.json`, beside the document's schema,",
        "`@fragiola/charts/schema/chart.json`.",
        "",
        "A series' values are never part of a command: they live in the data store",
        "(`createChartData`), under the series' id. In the examples below a time is in epoch",
        "milliseconds.",
        "",
        "The commands that move the keyboard's focus (`focus.next`, `focus.in`, ...) walk the",
        "series' points, so the model reads the store: give it to the model",
        "(`createChartModel(document, { data })`; `Chart.Root` does). Without it they are refused.",
        "",
        ...body,
    ].join("\n");
}

/** The page the catalogue gives now; throws when a command has no example or its example fails. */
export function expectedPage(): string {
    const make = sampleModel;
    const commands = make().get("commands") as readonly CommandInfo[];
    for (const command of commands) {
        if (!(command.name in EXAMPLES)) {
            throw new Error(`no example for "${command.name}"`);
        }
        if (!command.description) {
            throw new Error(`no description for "${command.name}"`);
        }
        const model = make();
        const before = BEFORE[command.name];
        if (before && !model.dispatch(before).ok) {
            throw new Error(`what "${command.name}" needs first fails`);
        }
        const result = model.dispatch({
            command: command.name,
            payload: EXAMPLES[command.name],
        });
        if (!result.ok) {
            throw new Error(
                `the example of "${command.name}" fails: ${result.error.code} ${result.error.path ?? ""} ${result.error.message}`,
            );
        }
    }
    return renderPage(commands);
}

function main(check: boolean): void {
    const expected = expectedPage();
    const actual = existsSync(OUT) ? readFileSync(OUT, "utf8") : undefined;
    if (check) {
        if (expected !== actual) {
            console.error(
                "site/docs/api/commands.mdx is out of date: run `pnpm generate:commands`",
            );
            process.exit(1);
        }
        console.log("check:commands: site/docs/api/commands.mdx is current");
        return;
    }
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, expected);
    console.log("generate-command-docs: wrote site/docs/api/commands.mdx");
}

// only when run, not when a test imports it
if (import.meta.main) {
    main(process.argv.includes("--check"));
}
