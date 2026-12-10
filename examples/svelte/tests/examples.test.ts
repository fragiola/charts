// examples/vue/tests/examples.test.ts for the Svelte app (from Pivot Table, fragiola/pivot-table, same
// author and licence, itself from Query Builder's and Calendar's).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
    collectFiles,
    type ExampleEntry,
    examplesApp,
    importsOf,
    listExampleSlugs,
    loadExamples,
} from "examples-shared/scripts/examples-lib";
import { beforeAll, describe, expect, it } from "vitest";

// The Svelte side of the example contract (examples/react/tests/examples.test.ts is the React one):
// every example of examples/react exists here with the same id, is Svelte components
// (`index.svelte` its entry) and `styles.ts`, imports only what a consumer can copy, assembles the
// chart itself, and keeps its classes in styles.ts, the React example's own (so every framework
// looks the same). The kit is the React kit, importing the Svelte package.

const APP = examplesApp("svelte");
const REACT = examplesApp("react");
const EXAMPLES_DIR = APP.examplesDir;

/** What an example file may import, besides relative files inside examples/. */
const ALLOWED = [
    /^svelte$/,
    // the adapter, its opt-in painters (`@fragiola/charts-svelte/canvas`) and its `Intl` formats
    /^@fragiola\/charts-svelte(?:\/(?:canvas|webgl|worker|format|export))?$/,
    /^@lucide\/svelte$/,
    /^#\/components\/(ui|atoms)\/[a-z-]+$/,
    /^#\/lib\/cn$/,
];

/** Site files under examples/ that are not example code. */
const SITE_FILES = [/\.generated\.ts$/, /\.md$/, /\.css$/];

/** The kit: React's, file for file. */
const KIT_FILES = [
    "announce.ts",
    "data.ts",
    "download.ts",
    "format.ts",
    "undo.ts",
    "url-state.ts",
];

function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? walk(path) : [path];
    });
}

const read = (file: string) => readFileSync(file, "utf-8");

/** A React source as this app writes it: the Svelte package for the React one. */
const forSvelte = (source: string) =>
    source.replaceAll("@fragiola/charts-react", "@fragiola/charts-svelte");

/** A Svelte component's markup: what is left once its `<script>` blocks are taken out. */
const markupOf = (source: string) =>
    source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");

/** Where a `.svelte` file styles itself instead of reading `styles.ts`. */
function inlineClasses(source: string): string[] {
    const markup = markupOf(source);
    const found: string[] = [];
    // a static class (`class="flex"`), or a bound one holding a string literal
    // (`class={on ? "a" : styles.b}`), or a `class:` directive
    for (const match of markup.matchAll(/\sclass="[^"]*"/g)) {
        found.push(match[0].trim());
    }
    for (const match of markup.matchAll(/\sclass=\{([^}]*)\}/g)) {
        if (/["'`]/.test(match[1] ?? "")) found.push(match[0].trim());
    }
    for (const match of markup.matchAll(/\sclass:[\w-]+/g)) {
        found.push(match[0].trim());
    }
    for (const match of source.matchAll(/\bcn\(/g)) {
        found.push(source.slice(match.index, match.index + 40));
    }
    return found;
}

let examples: ExampleEntry[] = [];

beforeAll(async () => {
    examples = await loadExamples(APP);
});

describe("the Svelte examples", () => {
    const slugs = listExampleSlugs(APP);

    it("are every example of examples/react, with the same ids, all in the manifest", () => {
        expect(slugs).toEqual(listExampleSlugs(REACT));
        expect(examples.map((example) => example.slug).sort()).toEqual(slugs);
    });

    it("import only what a consumer can copy", () => {
        const files = walk(EXAMPLES_DIR)
            .map((file) => relative(EXAMPLES_DIR, file))
            .filter(
                (file) => !SITE_FILES.some((pattern) => pattern.test(file)),
            );
        expect(files.length).toBeGreaterThan(0);
        for (const file of files) {
            for (const specifier of importsOf(read(join(EXAMPLES_DIR, file)))) {
                if (specifier.startsWith(".")) continue;
                expect(
                    ALLOWED.some((pattern) => pattern.test(specifier)),
                    `${file} imports "${specifier}"`,
                ).toBe(true);
            }
        }
    });

    it.each(slugs)(
        "%s shows in the code panel the files it is compiled from, index.svelte first",
        (slug) => {
            const { files } = collectFiles(APP, slug);
            expect(files[0]).toBe(`${slug}/index.svelte`);
            const example = examples.find((entry) => entry.slug === slug);
            expect(example?.files).toEqual(files);
        },
    );

    it.each(slugs)("%s renders <Chart.Root> in index.svelte", (slug) => {
        expect(read(join(EXAMPLES_DIR, slug, "index.svelte"))).toMatch(
            /<Chart\.Root\b/,
        );
    });

    it.each(slugs)(
        "%s keeps its classes in styles.ts, the React example's",
        (slug) => {
            const styles = join(EXAMPLES_DIR, slug, "styles.ts");
            expect(read(styles)).toBe(
                forSvelte(read(join(REACT.examplesDir, slug, "styles.ts"))),
            );
            for (const file of walk(join(EXAMPLES_DIR, slug))) {
                if (!file.endsWith(".svelte")) continue;
                expect(
                    inlineClasses(read(file)),
                    relative(EXAMPLES_DIR, file),
                ).toEqual([]);
            }
        },
    );

    it("finds inline classes the styles.ts rule forbids", () => {
        const component = (markup: string, script = "") =>
            `<script lang="ts">${script}</script>\n${markup}`;
        expect(
            inlineClasses(component('<div class="flex"></div>')),
        ).toHaveLength(1);
        expect(
            inlineClasses(component('<div class={on ? "a" : styles.b}></div>')),
        ).toHaveLength(1);
        expect(
            inlineClasses(component("<div class:active={on}></div>")),
        ).toHaveLength(1);
        expect(
            inlineClasses(component("<div></div>", 'const a = cn("x");')),
        ).toHaveLength(1);
        expect(
            inlineClasses(
                component(
                    "<div class={styles.tab}></div><p class={styles.dot(state)}></p>",
                    'const label = "class=\\"x\\"";',
                ),
            ),
        ).toEqual([]);
    });

    it("use the app's API only: never engine.adapter (an adapter's side)", () => {
        for (const file of walk(EXAMPLES_DIR)) {
            if (!/\.(ts|svelte)$/.test(file)) continue;
            expect(read(file), relative(EXAMPLES_DIR, file)).not.toMatch(
                /\.adapter\b/,
            );
        }
    });

    it("copy React's framework-free sibling modules (the Svelte package for the React one)", () => {
        for (const slug of slugs) {
            for (const file of walk(join(REACT.examplesDir, slug))) {
                const name = relative(REACT.examplesDir, file);
                if (!name.endsWith(".ts") || name.endsWith("styles.ts")) {
                    continue;
                }
                const source = read(file);
                // a module of React code (a hook) has its Svelte counterpart, not a copy
                if (/from "react"/.test(source)) continue;
                expect(read(join(EXAMPLES_DIR, name)), name).toBe(
                    forSvelte(source),
                );
            }
        }
    });
});

describe("the app", () => {
    // a Svelte app installs one package: the Svelte package brings the core and re-exports it
    const APP_ROOT = join(import.meta.dirname, "..");

    it("depends on @fragiola/charts-svelte only, and never imports @fragiola/charts", () => {
        const manifest = read(join(APP_ROOT, "package.json"));
        expect(manifest).toContain('"@fragiola/charts-svelte"');
        expect(manifest).not.toContain('"@fragiola/charts"');
        const files = ["src", "tests"]
            .flatMap((dir) => walk(join(APP_ROOT, dir)))
            .filter((file) => /\.(ts|svelte)$/.test(file));
        expect(files.length).toBeGreaterThan(0);
        for (const file of files) {
            expect(
                importsOf(read(file)),
                relative(APP_ROOT, file),
            ).not.toContain("@fragiola/charts");
        }
    });
});

describe("the kit", () => {
    it("is the React kit, importing the Svelte package", () => {
        expect(readdirSync(join(EXAMPLES_DIR, "_kit")).sort()).toEqual(
            [...KIT_FILES].sort(),
        );
        for (const file of KIT_FILES) {
            expect(read(join(EXAMPLES_DIR, "_kit", file)), file).toBe(
                forSvelte(read(join(REACT.examplesDir, "_kit", file))),
            );
        }
    });
});
