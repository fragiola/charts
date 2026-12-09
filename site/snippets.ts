// The code blocks of the pages, as files a test can compile and run (site/tests/snippets.test.ts).
//
// A fenced block takes a language and an optional `title="…"` (the contract allows nothing else),
// so the title is what says a block is a whole file:
//
// - a `ts` or `tsx` block **with a title** (`title="chart.tsx"`) is a module. It is written to
//   `site/.snippets/run-<pid>/<page>/<title>` and type-checked against the packages' sources, so it must be
//   complete: its imports, and nothing the page does not show. It may import the packages, React
//   and the other titled blocks of its page (`./chart`), nothing else. Titles are unique on a page.
// - a titled `.ts` module that imports only `@fragiola/charts` (and its `/format` entry, and
//   sibling modules that do the same) and has no `declare` statement also **runs** in the test,
//   in Node, against the real model: it must not throw.
// - a block without a title is a fragment (one call, one line of a file shown above): it is not
//   compiled, and the docs-reference test still checks the names it uses.
// - a `json` block must parse, and one that is a chart document (`"version": 1`) must validate.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

// one folder per run (the process id), so two runs at once never write over each other
export const SNIPPETS_DIR = join(
    import.meta.dirname,
    ".snippets",
    `run-${process.pid}`,
);

/** A fenced code block of a page. */
export interface Snippet {
    /** the page it is on (`guides/testing`) */
    page: string;
    /** the line of its opening fence, from 1 */
    line: number;
    lang: string;
    title: string | undefined;
    code: string;
}

/** Every fenced block of a page, dedented (a block inside `<Tab>` is indented with it). */
export function snippetsOf(page: string, source: string): Snippet[] {
    const snippets: Snippet[] = [];
    const lines = source.split("\n");
    for (let index = 0; index < lines.length; index++) {
        const open = /^(\s*)(`{3,})([\w+-]+)(?:\s+title="([^"]*)")?\s*$/.exec(
            lines[index] ?? "",
        );
        if (!open) continue;
        const [, indent = "", fence = "", lang = "", title] = open;
        const body: string[] = [];
        let end = index + 1;
        for (; end < lines.length; end++) {
            const line = lines[end] ?? "";
            if (line.trim() === fence) break;
            body.push(
                line.startsWith(indent) ? line.slice(indent.length) : line,
            );
        }
        snippets.push({
            page,
            line: index + 1,
            lang,
            title,
            code: `${body.join("\n")}\n`,
        });
        index = end;
    }
    return snippets;
}

/** The blocks that are whole TypeScript modules: a `ts` or `tsx` block with a file title. */
export function isModule(snippet: Snippet): boolean {
    return (
        (snippet.lang === "ts" || snippet.lang === "tsx") &&
        snippet.title !== undefined &&
        /^[\w.-]+\.tsx?$/.test(snippet.title)
    );
}

/** The files a page's titled blocks make: modules, and the CSS and JSON they may import. */
export function isFile(snippet: Snippet): boolean {
    return (
        isModule(snippet) ||
        (snippet.title !== undefined &&
            /^[\w.-]+\.(css|json)$/.test(snippet.title))
    );
}

/** Where a titled block is written. */
export function fileOf(snippet: Snippet): string {
    return join(SNIPPETS_DIR, snippet.page, snippet.title ?? "");
}

/** The module specifiers a block imports (`import … from "x"`, `import "x"`, `import("x")`). */
export function importsOf(code: string): string[] {
    return [
        ...code.matchAll(
            /(?:^|\n)\s*(?:import|export)\s[^"';]*?from\s*"([^"]+)"/g,
        ),
        ...code.matchAll(/(?:^|\n)\s*import\s*"([^"]+)"/g),
        ...code.matchAll(/\bimport\(\s*"([^"]+)"\s*\)/g),
    ].map(([, specifier]) => specifier ?? "");
}

const RUNNABLE_PACKAGES = new Set([
    "@fragiola/charts",
    "@fragiola/charts/format",
]);

/**
 * Whether a module runs in Node as written: a `.ts` file with no `declare`, importing only the
 * core (and `/format`) and sibling modules that run too.
 */
export function isRunnable(snippet: Snippet, siblings: Snippet[]): boolean {
    const seen = new Set<Snippet>();
    const runs = (current: Snippet): boolean => {
        if (seen.has(current)) return true;
        seen.add(current);
        if (!isModule(current) || !current.title?.endsWith(".ts")) return false;
        if (/^\s*declare\s/m.test(current.code)) return false;
        return importsOf(current.code).every((specifier) => {
            if (RUNNABLE_PACKAGES.has(specifier)) return true;
            if (!specifier.startsWith("./")) return false;
            const sibling = siblings.find(
                (other) =>
                    other.title === `${specifier.slice(2)}.ts` ||
                    other.title === specifier.slice(2),
            );
            return sibling !== undefined && runs(sibling);
        });
    };
    return runs(snippet);
}

/** Removes what `writeSnippets` wrote. */
export function removeSnippets(): void {
    rmSync(SNIPPETS_DIR, { recursive: true, force: true });
}

/** Writes every titled block of the pages under `site/.snippets`, with the tsconfig that checks them. */
export function writeSnippets(pages: Map<string, string>): Snippet[] {
    rmSync(SNIPPETS_DIR, { recursive: true, force: true });
    const files = [...pages]
        .flatMap(([page, source]) => snippetsOf(page, source))
        .filter(isFile);
    for (const snippet of files) {
        const file = fileOf(snippet);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, snippet.code);
    }
    mkdirSync(SNIPPETS_DIR, { recursive: true });
    writeFileSync(
        join(SNIPPETS_DIR, "tsconfig.json"),
        `${JSON.stringify(
            {
                extends: "../../../tsconfig.base.json",
                compilerOptions: {
                    types: ["node"],
                    // a page shows a value without using it, and imports its own CSS
                    noUnusedLocals: false,
                    noUnusedParameters: false,
                    noUncheckedSideEffectImports: false,
                    resolveJsonModule: true,
                },
                include: ["**/*.ts", "**/*.tsx"],
            },
            null,
            4,
        )}\n`,
    );
    return files;
}
