// What the docs-reference test reads from the packages' sources: the names each entry exports,
// and the fields of a declared type. TypeScript 7 (the native compiler) ships no JavaScript
// compiler API, so the sources are read as text, which is enough for this codebase's formatting
// (Biome): one member per line, four spaces deep.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { exportedNames } from "../scripts/exported-names.ts";

const ROOT = join(import.meta.dirname, "..");
export const CORE_SRC = join(ROOT, "packages/core/src");
export const REACT_SRC = join(ROOT, "packages/react/src");

const read = (path: string) => readFileSync(path, "utf-8");

/** Every `.ts` / `.tsx` file under a directory. */
export function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sourceFiles(path);
        return /\.tsx?$/.test(name) ? [path] : [];
    });
}

/** The subpath entries of both packages: `""` is the main one. */
export const ENTRIES = [
    "",
    "canvas",
    "webgl",
    "worker",
    "format",
    "export",
] as const;
export type Entry = (typeof ENTRIES)[number];

const entryFile = (src: string, entry: Entry) =>
    join(src, `${entry || "index"}.ts`);

/** The names the core's entry exports. */
export function coreExports(entry: Entry): string[] {
    return exportedNames(read(entryFile(CORE_SRC, entry)));
}

/** The names the React entry adds to the core entry it re-exports whole. */
export function reactExports(entry: Entry): string[] {
    return exportedNames(read(entryFile(REACT_SRC, entry)));
}

/** A part of the `Chart` namespace: `Chart.<name>` is the component `component` of `file`. */
export interface Part {
    name: string;
    component: string;
    file: string;
}

/** The parts, from `packages/react/src/parts.ts`: `export { ChartArea as Area } from "./…"`. */
export function parts(): Part[] {
    const source = read(join(REACT_SRC, "parts.ts"));
    return [
        ...source.matchAll(/export \{([^}]*)\} from "\.\/([^"]+)";/g),
    ].flatMap(([, list = "", file = ""]) =>
        list
            .split(",")
            .map((raw) => raw.trim())
            .filter(Boolean)
            .map((raw) => {
                const [component = "", name = component] =
                    raw.split(/\s+as\s+/);
                return { name, component, file: join(REACT_SRC, file) };
            }),
    );
}

/** The components of the React painter and format entries, with their files. */
export function entryComponents(): Part[] {
    return (["canvas", "webgl", "worker", "format"] as const).flatMap((entry) =>
        [
            ...read(entryFile(REACT_SRC, entry)).matchAll(
                /export \{([^}]*)\} from "\.\/([^"]+\.tsx)";/g,
            ),
        ].flatMap(([, list = "", file = ""]) =>
            list
                .split(",")
                .map((raw) => raw.trim())
                .filter((raw) => /^Chart[A-Z]\w*$/.test(raw))
                .map((name) => ({
                    name,
                    component: name,
                    file: join(REACT_SRC, file),
                })),
        ),
    );
}

/** A declared `interface` or `type`: where it is, what it extends or is made of, its fields. */
export interface Declaration {
    name: string;
    file: string;
    /** the names it is built from: an interface's bases, an alias' top-level type names */
    bases: string[];
    /** the members of its own object types, at their first level */
    fields: string[];
    /** the string literals of an alias that is a union of them (`"a" | "b"`) */
    literals: string[];
}

/** Drops `<…>` type arguments, so that only the names a type is made of are left. */
function withoutTypeArguments(text: string): string {
    let depth = 0;
    let out = "";
    for (let index = 0; index < text.length; index++) {
        const char = text[index];
        if (char === "<") depth++;
        else if (char === ">" && text[index - 1] !== "=")
            depth = Math.max(0, depth - 1);
        else if (depth === 0) out += char;
    }
    return out;
}

/** Parses the declaration that starts on line `start` of `lines`. */
function parse(lines: string[], start: number, file: string): Declaration {
    const header = /^(?:export )?(interface|type) (\w+)/.exec(
        lines[start] ?? "",
    );
    const kind = header?.[1] ?? "";
    const name = header?.[2] ?? "";
    const fields: string[] = [];
    let outside = "";
    let braces = 0;
    // parentheses opened inside a body (a method's parameters) and around one (`A & (B | C)`)
    let parens = 0;
    let outerParens = 0;
    let comment = false;
    let opened = false;
    for (let index = start; index < lines.length; index++) {
        const line = lines[index] ?? "";
        const trimmed = line.trim();
        if (comment || trimmed.startsWith("/*")) {
            comment = !trimmed.includes("*/");
            continue;
        }
        if (trimmed.startsWith("//")) continue;
        if (braces === 1 && parens === 0) {
            const field =
                /^(?:readonly\s+)?(?:"([\w-]+)"|([A-Za-z_]\w*))\??\s*[:(<]/.exec(
                    trimmed,
                );
            const fieldName = field?.[1] ?? field?.[2];
            if (fieldName) fields.push(fieldName);
        } else if (braces === 0 && /^[|&]\s*\{/.test(trimmed)) {
            // a member of a union or an intersection written on one line: `| { level: …; … }`
            for (const [, inline = ""] of trimmed.matchAll(
                /[{;]\s*(?:readonly\s+)?([A-Za-z_]\w*)\??\s*:/g,
            )) {
                fields.push(inline);
            }
        }
        const code = line.replace(/"(?:[^"\\]|\\.)*"/g, (text) =>
            braces === 0 ? text : '""',
        );
        for (const char of code) {
            if (
                braces === 0 &&
                parens === 0 &&
                outerParens === 0 &&
                char !== "{"
            )
                outside += char;
            if (char === "{") braces++;
            else if (char === "}") braces--;
            else if (char === "(" && braces === 0) outerParens++;
            else if (char === ")" && braces === 0) outerParens--;
            else if (char === "(") parens++;
            else if (char === ")") parens--;
        }
        outside += "\n";
        if (line.includes("{")) opened = true;
        if (braces !== 0 || parens !== 0 || outerParens !== 0) continue;
        if (kind === "interface" ? opened : trimmed.endsWith(";")) break;
    }
    // `Omit<Base, …>` and its kind are made of their first argument
    // (nested: `Readonly<Omit<Base, …>>` is made of `Base`)
    let unwrapped = outside.replace(/^(?:export )?(?:interface|type) \w+/, "");
    for (let before = ""; before !== unwrapped; ) {
        before = unwrapped;
        unwrapped = unwrapped.replace(
            /\b(?:Omit|Pick|Partial|Required|Readonly)<\s*(?!(?:Omit|Pick|Partial|Required|Readonly)<)(\w+)/g,
            "$1 & Unwrapped<",
        );
    }
    const made = withoutTypeArguments(unwrapped);
    const bases = [...made.matchAll(/\b([A-Z]\w*)\b/g)]
        .map(([, base]) => base ?? "")
        .filter((base) => base !== name);
    const literals = [...made.matchAll(/"([^"]*)"/g)].map(
        ([, literal]) => literal ?? "",
    );
    return {
        name,
        file,
        bases: [...new Set(bases)],
        fields: [...new Set(fields)],
        literals,
    };
}

let index: Map<string, Declaration[]> | undefined;

/** Every `interface` and `type` declared in the two packages, by name. */
function declarations(): Map<string, Declaration[]> {
    if (index) return index;
    index = new Map();
    for (const file of [...sourceFiles(CORE_SRC), ...sourceFiles(REACT_SRC)]) {
        const lines = read(file).split("\n");
        lines.forEach((line, start) => {
            if (!/^(?:export )?(?:interface|type) \w+/.test(line)) return;
            const declaration = parse(lines, start, file);
            index?.set(declaration.name, [
                ...(index.get(declaration.name) ?? []),
                declaration,
            ]);
        });
    }
    return index;
}

/** The declaration of a name: the one in `file` when there are several. */
export function declarationOf(
    name: string,
    file?: string,
): Declaration | undefined {
    const found = declarations().get(name) ?? [];
    return found.find((declaration) => declaration.file === file) ?? found[0];
}

/** The props every part takes (`PartProps`), documented once: never followed into. */
const COMMON = new Set(["PartProps", "SvgPartProps", "HtmlPartProps"]);

/**
 * The fields of a type, with those of the types it is built from (an interface's bases, the
 * members of an alias' intersection), less the common part props.
 */
export function fieldsOf(name: string, file?: string): string[] {
    const seen = new Set<string>();
    const fields = new Set<string>();
    const visit = (current: string, from?: string) => {
        if (seen.has(current) || COMMON.has(current)) return;
        seen.add(current);
        const declaration = declarationOf(current, from);
        if (!declaration) return;
        for (const field of declaration.fields) fields.add(field);
        for (const base of declaration.bases) visit(base, declaration.file);
    };
    visit(name, file);
    return [...fields];
}

/** The members of a union of string literals (`KeyAction`, `CommandErrorCode`). */
export function literalsOf(name: string): string[] {
    return declarationOf(name)?.literals ?? [];
}

/** The state type of a part: the first type argument of its props' `…PartProps<State, …>`. */
export function stateTypeOf(part: Part): string | undefined {
    const source = read(part.file);
    const start = source.indexOf(`export type ${part.component}Props`);
    const interfaceStart = source.indexOf(
        `export interface ${part.component}Props`,
    );
    const from = start >= 0 ? start : interfaceStart;
    if (from < 0) return undefined;
    return /(?:Svg|Html)?PartProps<\s*(\w+)/.exec(
        source.slice(from, from + 600),
    )?.[1];
}

/** The `data-*` attributes a source file writes, and the `data-charts-part` names it gives. */
export function attributesOf(file: string): {
    attributes: string[];
    partNames: string[];
} {
    const source = read(file);
    const attributes = new Set<string>();
    const partNames = new Set<string>();
    for (const [, name = ""] of source.matchAll(
        /"?(?:data-)?charts-part"?(?::\s*|=)"([a-z-]+)"/g,
    )) {
        partNames.add(name);
    }
    // a key (`"data-row":`), a JSX attribute (`data-row={…}`), or one its JSDoc names (`data-row`)
    for (const match of source.matchAll(
        /"data-([a-z-]+)":|\sdata-([a-z-]+)=|`data-([a-z-]+)`/g,
    )) {
        const name = match[1] ?? match[2] ?? match[3] ?? "";
        if (name && name !== "charts-part") attributes.add(name);
    }
    for (const [, body = ""] of source.matchAll(
        /dataAttributes\(\{([\s\S]*?)\n\s*\}\)/g,
    )) {
        let depth = 0;
        let entry = "";
        const entries: string[] = [];
        for (const char of `${body},`) {
            if ("([{".includes(char)) depth++;
            if (")]}".includes(char)) depth--;
            if (char === "," && depth === 0) {
                entries.push(entry.trim());
                entry = "";
            } else entry += char;
        }
        for (const raw of entries) {
            const key = /^"?([\w-]+)"?\s*(?::|$)/.exec(raw)?.[1];
            if (key && key !== "charts-part" && !raw.startsWith("...")) {
                attributes.add(
                    key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`),
                );
            }
        }
    }
    return { attributes: [...attributes], partNames: [...partNames] };
}

/** `name` appears in a page as code: `` `name` ``, `` `name<…>` ``, `` `name(…)` ``, `` `name.x` ``. */
export function mentions(mdx: string, name: string): boolean {
    return new RegExp(`\`${name.replace(/\$/g, "\\$")}[\`<(.\\[ ]`).test(mdx);
}

/** The names in the first cell of every table row: `` | `name(…)` | `` gives `name`. */
export function tableRowNames(mdx: string): Set<string> {
    const names = new Set<string>();
    for (const [, cell = ""] of mdx.matchAll(/^\|([^|\n]*)\|/gm)) {
        for (const [, code = ""] of cell.matchAll(/`([^`]+)`/g)) {
            names.add(code.replace(/^"|"$/g, "").split(/[(<\s?:=]/)[0] ?? code);
        }
    }
    return names;
}

/** A section of a page: from the heading whose text is `` `title` `` or `title` to the next of its level. */
export function sectionOf(mdx: string, title: string): string | undefined {
    const lines = mdx.split("\n");
    const start = lines.findIndex((line) => {
        const heading = /^(#{2,4}) (.+)$/.exec(line);
        return heading?.[2]?.replace(/`/g, "").trim() === title;
    });
    if (start < 0) return undefined;
    const level = /^(#+)/.exec(lines[start] ?? "")?.[1]?.length ?? 2;
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((line) => {
        const heading = /^(#{2,4}) /.exec(line);
        return heading !== null && (heading[1]?.length ?? 9) <= level;
    });
    return rest.slice(0, end < 0 ? undefined : end).join("\n");
}
