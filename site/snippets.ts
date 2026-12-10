// The code blocks of the pages, as files a test can compile and run (site/tests/snippets.test.ts).
//
// A fenced block takes a language and an optional `title="…"` (the contract allows nothing else),
// so the title is what says a block is a whole file. A page shows each adapter's code inside
// `<Framework name="react">` / `<Framework name="vue">`; a block outside any `<Framework>` is
// every framework's (the core, the CSS, the JSON).
//
// - a `ts` or `tsx` block **with a title** (`title="chart.tsx"`) outside the Vue framework is a
//   React module (a core module, outside any framework). It is written to
//   `site/.snippets/run-<pid>/react/<page>/<title>` and type-checked against the packages'
//   sources, so it must be complete: its imports, and nothing the page does not show. It may
//   import the packages, React and the other titled blocks of its page (`./chart`), nothing else.
// - a `vue` block titled `<name>.vue`, and a titled `ts` block inside `<Framework name="vue">`, is
//   a Vue module: written to `…/vue/<page>/<title>` with the page's titled blocks outside any
//   framework, and type-checked by `vue-tsc` (an unknown component in a template is an error).
// - a titled `ts` block inside `<Framework name="angular">` is an Angular module: written to
//   `…/angular/<page>/<title>` with the page's titled blocks outside any framework, and compiled
//   by `ngc` with strict templates (its components' templates are type-checked against the
//   directives, an unknown element or binding is an error). Angular modules are compiled, not
//   rendered: the Angular package does not render on a server (decision 201). An `html` block
//   (a template shown on its own) is a fragment, like any untitled block.
// - a `svelte` block titled `<name>.svelte`, and a titled `ts` block inside
//   `<Framework name="svelte">`, is a Svelte module: written to `…/svelte/<page>/<title>` with the
//   page's titled blocks outside any framework, and type-checked by `svelte-check` (a warning is
//   an error too).
// - a page about one adapter (`api/vue`, `api/angular`, `api/svelte`) shows that adapter's code
//   outside any `<Framework>`: its blocks are that framework's.
// - titles are unique on a page, per framework.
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

/** The frameworks a page shows code for, each in its own `<Framework name="…">`. */
export type SnippetFramework = "react" | "vue" | "angular" | "svelte";

/** Every framework, in the order the projects are written. */
export const SNIPPET_FRAMEWORKS: readonly SnippetFramework[] = [
    "react",
    "vue",
    "angular",
    "svelte",
];

/** The pages about one adapter: their blocks are that adapter's, with no `<Framework>`. */
export const ONE_ADAPTER_PAGES: Readonly<Record<string, SnippetFramework>> = {
    "api/vue": "vue",
    "api/angular": "angular",
    "api/svelte": "svelte",
};

/** A fenced code block of a page. */
export interface Snippet {
    /** the page it is on (`guides/testing`) */
    page: string;
    /** the line of its opening fence, from 1 */
    line: number;
    lang: string;
    title: string | undefined;
    code: string;
    /** the `<Framework>` it is in; none: every framework's */
    framework: SnippetFramework | undefined;
}

/** Every fenced block of a page, dedented (a block inside `<Tab>` is indented with it). */
export function snippetsOf(page: string, source: string): Snippet[] {
    const snippets: Snippet[] = [];
    const lines = source.split("\n");
    const outside = ONE_ADAPTER_PAGES[page];
    let framework: SnippetFramework | undefined = outside;
    for (let index = 0; index < lines.length; index++) {
        const text = lines[index] ?? "";
        const tag = /^\s*<Framework\s+name="(\w+)"\s*>/.exec(text);
        if (tag) {
            framework = tag[1] as SnippetFramework;
            continue;
        }
        if (/^\s*<\/Framework>/.test(text)) {
            framework = outside;
            continue;
        }
        const open = /^(\s*)(`{3,})([\w+-]+)(?:\s+title="([^"]*)")?\s*$/.exec(
            text,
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
            framework,
        });
        index = end;
    }
    return snippets;
}

/** The blocks that are whole TypeScript modules for React or the core: a titled `ts` / `tsx`. */
export function isModule(snippet: Snippet): boolean {
    return (
        (snippet.framework === undefined || snippet.framework === "react") &&
        (snippet.lang === "ts" || snippet.lang === "tsx") &&
        snippet.title !== undefined &&
        /^[\w.-]+\.tsx?$/.test(snippet.title)
    );
}

/** The blocks that are whole Vue modules: a titled `vue` block, a titled `ts` one in Vue's. */
export function isVueModule(snippet: Snippet): boolean {
    if (snippet.title === undefined) return false;
    if (snippet.lang === "vue") return /^[\w.-]+\.vue$/.test(snippet.title);
    return (
        snippet.framework === "vue" &&
        snippet.lang === "ts" &&
        /^[\w.-]+\.ts$/.test(snippet.title)
    );
}

/** The blocks that are whole Angular modules: a titled `ts` block in Angular's. */
export function isAngularModule(snippet: Snippet): boolean {
    return (
        snippet.framework === "angular" &&
        snippet.lang === "ts" &&
        snippet.title !== undefined &&
        /^[\w.-]+\.ts$/.test(snippet.title)
    );
}

/** The blocks that are whole Svelte modules: a titled `svelte` block, a titled `ts` one in Svelte's. */
export function isSvelteModule(snippet: Snippet): boolean {
    if (snippet.title === undefined) return false;
    if (snippet.lang === "svelte") {
        return /^[\w.-]+\.svelte$/.test(snippet.title);
    }
    return (
        snippet.framework === "svelte" &&
        snippet.lang === "ts" &&
        /^[\w.-]+\.ts$/.test(snippet.title)
    );
}

/** A titled CSS or JSON block: a file a module may import. */
const isAsset = (snippet: Snippet) =>
    snippet.title !== undefined && /^[\w.-]+\.(css|json)$/.test(snippet.title);

/** The files of a framework's project: its modules, the shared modules, and the assets. */
export function filesOf(
    framework: SnippetFramework,
    snippets: readonly Snippet[],
): Snippet[] {
    return snippets.filter((snippet) => {
        if (snippet.framework !== undefined && snippet.framework !== framework)
            return false;
        if (isAsset(snippet)) return true;
        const shared = snippet.framework === undefined && isModule(snippet);
        if (framework === "vue") return isVueModule(snippet) || shared;
        if (framework === "angular") {
            return isAngularModule(snippet) || shared;
        }
        if (framework === "svelte") return isSvelteModule(snippet) || shared;
        return isModule(snippet);
    });
}

/** Where a titled block is written, in a framework's project. */
export function fileOf(
    snippet: Snippet,
    framework: SnippetFramework = snippet.framework ?? "react",
): string {
    return join(SNIPPETS_DIR, framework, snippet.page, snippet.title ?? "");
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
                    isModule(other) &&
                    (other.title === `${specifier.slice(2)}.ts` ||
                        other.title === specifier.slice(2)),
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

const json = (value: unknown) => `${JSON.stringify(value, null, 4)}\n`;

/** The compiler options both projects share: a page shows a value without using it. */
const LOOSE = {
    noUnusedLocals: false,
    noUnusedParameters: false,
    noUncheckedSideEffectImports: false,
    resolveJsonModule: true,
};

/**
 * Writes every titled block of the pages under `site/.snippets`, one project per framework
 * (`react/`, checked by `tsc`; `vue/`, checked by `vue-tsc`; `angular/`, compiled by `ngc`;
 * `svelte/`, checked by `svelte-check`), each with its tsconfig.
 */
export function writeSnippets(pages: Map<string, string>): Snippet[] {
    rmSync(SNIPPETS_DIR, { recursive: true, force: true });
    const all = [...pages].flatMap(([page, source]) =>
        snippetsOf(page, source),
    );
    const written: Snippet[] = [];
    for (const framework of SNIPPET_FRAMEWORKS) {
        for (const snippet of filesOf(framework, all)) {
            const file = fileOf(snippet, framework);
            mkdirSync(dirname(file), { recursive: true });
            writeFileSync(file, snippet.code);
            if (!written.includes(snippet)) written.push(snippet);
        }
    }
    mkdirSync(join(SNIPPETS_DIR, "react"), { recursive: true });
    writeFileSync(
        join(SNIPPETS_DIR, "react", "tsconfig.json"),
        json({
            extends: "../../../../tsconfig.base.json",
            compilerOptions: { types: ["node"], ...LOOSE },
            include: ["**/*.ts", "**/*.tsx"],
        }),
    );
    mkdirSync(join(SNIPPETS_DIR, "vue"), { recursive: true });
    writeFileSync(
        join(SNIPPETS_DIR, "vue", "tsconfig.json"),
        json({
            extends: "../../../../tsconfig.base.json",
            compilerOptions: {
                jsx: "preserve",
                types: ["node"],
                ...LOOSE,
            },
            include: ["**/*.ts", "**/*.vue"],
            // a part used in a template but not imported is an error
            vueCompilerOptions: { checkUnknownComponents: true },
        }),
    );
    mkdirSync(join(SNIPPETS_DIR, "angular"), { recursive: true });
    writeFileSync(
        join(SNIPPETS_DIR, "angular", "tsconfig.json"),
        json({
            extends: "../../../../tsconfig.base.json",
            compilerOptions: {
                types: ["node"],
                // the Angular compiler's own (examples/angular, packages/angular)
                useDefineForClassFields: false,
                ...LOOSE,
            },
            // the templates checked as the examples app's are: an unknown element, input or
            // binding, or a value of the wrong type, is an error
            angularCompilerOptions: {
                strictTemplates: true,
                strictInjectionParameters: true,
                strictInputAccessModifiers: true,
                strictStandalone: true,
                typeCheckHostBindings: true,
            },
            // the adapter from its sources (the source condition), compiled with the pages
            include: ["**/*.ts", "../../../../packages/angular/src/**/*.ts"],
        }),
    );
    mkdirSync(join(SNIPPETS_DIR, "svelte"), { recursive: true });
    writeFileSync(
        join(SNIPPETS_DIR, "svelte", "tsconfig.json"),
        json({
            extends: "../../../../tsconfig.base.json",
            // a component without `lang="ts"` is JavaScript, checked too
            compilerOptions: {
                types: ["node", "svelte"],
                allowJs: true,
                checkJs: true,
                ...LOOSE,
            },
            include: ["**/*.ts", "**/*.svelte"],
        }),
    );
    return written;
}
