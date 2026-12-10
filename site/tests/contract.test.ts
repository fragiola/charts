// From Pivot Table (fragiola/charts, site/tests/contract.test.ts), same author and licence
// (itself from Query Builder's, Calendar's, Primitives' and Tree's).
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { compile, createProcessor } from "@mdx-js/mdx";
import { beforeAll, describe, expect, it } from "vitest";
import {
    CATEGORIES,
    CATEGORY_TITLES,
} from "../../examples/shared/src/meta-types.ts";
import { THEMES } from "../../examples/shared/src/themes/themes.ts";
import {
    type Base,
    CONTRACT_VERSION,
    contractVersion,
    contractVersionOf,
    contractVersionProblem,
    findWwwContract,
    frontmatter,
    LIMITS,
    registryFrameworksProblems,
    type Site,
    validateExport,
    validateSite,
} from "../contract.ts";
import { baseProblem, readExamplesSource, readSite } from "../sources.ts";

// The export is checked in memory against the site export contract (fragiola/www CONTRACT.md,
// v1.10) as www checks it, and against what this project decided for its own pages
// (guidelines docs/site.md: Dockable's information architecture, and the landing's rules).

let site: Site;
beforeAll(async () => {
    site = await readSite();
});

/** Where the tests' own page lives: a path no real page has, listed in the config only for them. */
const FIXTURE = "tests/fixture";

/**
 * The site with one more page, the tests' own at `FIXTURE`, listed in a section of its own: every
 * real page stays as it is, so a link to one of them (`/docs/getting-started/first-chart#the-data`)
 * still resolves.
 */
const withPage = (source: string): Site => ({
    ...site,
    config: {
        ...site.config,
        sections: [
            ...site.config.sections,
            { label: "Fixture", pages: [{ label: "Fixture", path: FIXTURE }] },
        ],
    },
    pages: new Map([...site.pages, [FIXTURE, source]]),
});

const PAGE = (body: string) =>
    `---\ntitle: A page\ndescription: A page that exists only in this test, long enough to be a valid description.\n---\n\n${body}\n`;

describe("the site export", () => {
    it("implements contract v1.10", () => {
        expect(CONTRACT_VERSION).toBe("1.10");
    });

    it("refuses v1.10's registry per framework, which it has no checks for", () => {
        expect(registryFrameworksProblems(site.project)).toEqual([]);
        expect(
            registryFrameworksProblems({
                registry: {
                    namespace: "@fragiola",
                    frameworks: { react: { command: "npx x add {name}" } },
                },
            }).join("\n"),
        ).toMatch(/registry\.frameworks \(v1\.10\) is not checked/);
        expect(
            registryFrameworksProblems({
                bases: [{ name: "base", title: "Base", framework: "react" }],
            }).join("\n"),
        ).toMatch(/bases\[\]\.framework \(v1\.10\) is not checked/);
    });

    it("reads the contract version from www's CONTRACT.md, the pinned one where www is absent", () => {
        const root = mkdtempSync(join(tmpdir(), "charts-contract-"));
        const repo = join(root, "charts", ".worktrees", "epic");
        mkdirSync(repo, { recursive: true });
        // CI: no www checked out beside the repository
        expect(findWwwContract(repo)).toBeUndefined();
        expect(contractVersion(findWwwContract(repo))).toEqual({
            version: CONTRACT_VERSION,
            source: "pinned",
        });
        // a checkout: www beside an ancestor of the worktree
        mkdirSync(join(root, "www"));
        const file = join(root, "www", "CONTRACT.md");
        writeFileSync(file, "# Site export contract, v1.10\n\nText.\n");
        expect(findWwwContract(repo)).toBe(file);
        const same = contractVersion(file);
        expect(same).toEqual({ version: "1.10", source: "www" });
        expect(contractVersionProblem(same)).toBeUndefined();
        // www moved on: the export says so instead of exporting against an old contract
        writeFileSync(file, "# Site export contract, v1.11\n");
        expect(contractVersionProblem(contractVersion(file))).toMatch(
            /v1\.11, this export implements v1\.10/,
        );
        // or still on an older one
        writeFileSync(file, "# Site export contract, v1.9\n");
        expect(contractVersionProblem(contractVersion(file))).toMatch(
            /v1\.9, this export implements v1\.10/,
        );
        writeFileSync(file, "# Something else\n");
        expect(() => contractVersion(file)).toThrow(/no "# Site export/);
        expect(contractVersionOf("## Site export contract, v1.10")).toBe(
            undefined,
        );
    });

    it("matches www's CONTRACT.md when it is checked out", () => {
        const version = contractVersion(findWwwContract());
        if (version.source === "www") {
            expect(contractVersionProblem(version)).toBeUndefined();
        } else {
            expect(version.version).toBe(CONTRACT_VERSION);
        }
    });

    it("refuses a base other than the project's", () => {
        expect(baseProblem("/charts", "charts")).toBeUndefined();
        expect(baseProblem("/docs", "charts")).toMatch(/under \/charts only/);
        expect(baseProblem("", "charts")).toMatch(/--base \//);
        expect(baseProblem("/charts/x", "charts")).toBeDefined();
    });

    it("passes its own validation", () => {
        expect(validateSite(site)).toEqual([]);
    });

    it("fails on what www rejects", () => {
        const cases: [string, RegExp][] = [
            ["See [x](/docs/nope).", /no page \/docs\/nope/],
            ["See [x](/ai/docs/mcp).", /nothing below it/],
            // v1.6 and v1.9 (§3.3): valid only when project.json declares `create` / `blocks`
            ["See [x](/create).", /no page \/create/],
            ["See [x](/blocks).", /no page \/blocks/],
            ["See [x](/blocks/forms#login).", /no page \/blocks\/forms/],
            ["See [x](../api/rules.mdx).", /relative link/],
            ["See [x](/examples/nope).", /no example "nope"/],
            ["# A heading", /#/],
            ['<Example id="nope" />', /is not an example/],
            ['<Hero title="x" />', /landing only/],
            ['<InstallCommand item="charts" />', /is not in r\//],
            ["<Unknown />", /not in the v1.1 vocabulary/],
        ];
        for (const [body, problem] of cases) {
            const problems = validateSite(withPage(PAGE(body)));
            expect(problems.join("\n"), body).toMatch(problem);
        }
    });

    it("accepts the reserved /ai link, with an anchor", () => {
        const problems = validateSite(
            withPage(
                PAGE(
                    "## Agents\n\nSee [the agent](/ai) and [its setup](/ai#set-it-up).",
                ),
            ),
        );
        expect(problems).toEqual([]);
    });

    it("keeps every real page: a link to a heading of one resolves", () => {
        expect(site.pages.has(FIXTURE)).toBe(false);
        expect(
            validateSite(
                withPage(
                    PAGE(
                        "See [the data](/docs/getting-started/first-chart#the-data).",
                    ),
                ),
            ),
        ).toEqual([]);
        expect(
            validateSite(
                withPage(
                    PAGE("See [x](/docs/getting-started/first-chart#nope)."),
                ),
            ).join("\n"),
        ).toMatch(/no heading #nope on \/docs\/getting-started\/first-chart/);
    });
});

/** A page's body: its frontmatter replaced by as many empty lines, so the lines stay the file's. */
const bodyOf = (source: string) =>
    source.replace(/^---\n[\s\S]*?\n---\n/, (block) =>
        "\n".repeat(block.split("\n").length - 1),
    );

const parser = createProcessor();

/**
 * Why MDX does not take a page, as www compiles it: a syntax error (an unclosed tag, a stray
 * brace), or a fenced code block never closed (CommonMark runs it to the end of the page, so only
 * its source says so). `undefined` when it compiles.
 */
async function mdxProblem(source: string): Promise<string | undefined> {
    const body = bodyOf(source);
    try {
        await compile(body);
    } catch (error) {
        return String(error);
    }
    const lines = body.split("\n");
    const unclosed: string[] = [];
    const visit = (node: {
        type: string;
        position?: { start: { line: number }; end: { line: number } };
        children?: unknown[];
    }) => {
        if (node.type === "code" && node.position) {
            const { start, end } = node.position;
            const open = /^\s*(`{3,}|~{3,})/.exec(lines[start.line - 1] ?? "");
            const close = (lines[end.line - 1] ?? "").trim();
            const fence = open?.[1];
            if (
                fence &&
                (end.line === start.line ||
                    !close.startsWith(fence) ||
                    close.replaceAll(fence[0] as string, "") !== "")
            ) {
                unclosed.push(
                    `a code block opened on line ${start.line} is never closed`,
                );
            }
        }
        for (const child of node.children ?? []) visit(child as never);
    };
    visit(parser.parse(body) as never);
    return unclosed[0];
}

describe("the MDX pages", () => {
    it("every page under site/docs compiles", async () => {
        // the landing and every page of the sidebar
        expect(site.pages.size).toBeGreaterThan(55);
        for (const [path, source] of site.pages) {
            expect(await mdxProblem(source), `${path}.mdx`).toBeUndefined();
        }
        // every page compiled in turn, four frameworks' code on each: more than the default
        // five seconds on a loaded machine (a test's time limit, not a budget)
    }, 60_000);

    it("fails a page with an unclosed fence, inside a component or at the end", async () => {
        const closed = PAGE("```ts\nconst a = 1;\n```\n\nAfter.");
        expect(await mdxProblem(closed)).toBeUndefined();
        const inside = PAGE(
            '<Framework name="react">\n\n```tsx\nconst a = 1;\n\n</Framework>\n\nAfter.',
        );
        expect(await mdxProblem(inside)).toBeDefined();
        const atEnd = PAGE("## Usage\n\n```ts\nconst a = 1;\n");
        expect(await mdxProblem(atEnd)).toMatch(
            /code block opened on line \d+ is never closed/,
        );
        // a longer fence is closed only by one as long
        expect(await mdxProblem(PAGE("````md\n```ts\nx\n```\n"))).toMatch(
            /never closed/,
        );
        expect(await mdxProblem(PAGE("A stray { brace."))).toBeDefined();
    });
});

describe("project.json", () => {
    it("declares the project", () => {
        const { project } = site;
        expect(project).toMatchObject({
            contract: 1,
            slug: "charts",
            title: "Charts",
            frameworks: ["react", "vue", "angular", "svelte"],
            defaultFramework: "react",
            repository: "https://github.com/fragiola/charts",
        });
        const length = [...project.description].length;
        expect(length).toBeGreaterThanOrEqual(LIMITS.description.min);
        expect(length).toBeLessThanOrEqual(LIMITS.description.max);
        expect(project.keywords?.length).toBeGreaterThanOrEqual(1);
        expect(project.keywords?.length).toBeLessThanOrEqual(8);
        for (const keyword of project.keywords ?? []) {
            expect(keyword).toBe(keyword.toLowerCase());
        }
        // nothing this project does not ship
        expect(project.registry).toBeUndefined();
        expect("create" in project).toBe(false);
        // v1.8: one base, so no bases to switch between (§2)
        expect("bases" in project).toBe(false);
        // v1.9: no Blocks page (§2)
        expect("blocks" in project).toBe(false);
    });

    it("checks bases when a project declares them (v1.8)", () => {
        const withBases = (bases: unknown): string[] =>
            validateSite({
                ...site,
                project: { ...site.project, bases: bases as Base[] },
            });
        expect(
            withBases([
                {
                    name: "primitives",
                    title: "Fragiola Primitives",
                    default: true,
                },
                { name: "base", title: "Base UI" },
            ]),
        ).toEqual([]);
        const cases: [unknown, RegExp][] = [
            [[], /2–8 bases/],
            [[{ name: "a", title: "A", default: true }], /2–8 bases/],
            [
                Array.from({ length: 9 }, (_, i) => ({
                    name: `b${i}`,
                    title: "B",
                    default: i === 0,
                })),
                /2–8 bases/,
            ],
            [
                [
                    { name: "a", title: "A", default: true },
                    { name: "a", title: "A again" },
                ],
                /"a" is listed twice/,
            ],
            [
                [
                    { name: "Base UI", title: "Base UI", default: true },
                    { name: "b", title: "B" },
                ],
                /is not a base name/,
            ],
            [
                [
                    { name: "index", title: "Index", default: true },
                    { name: "b", title: "B" },
                ],
                /is not a base name/,
            ],
            [
                [
                    { name: "a", title: "", default: true },
                    { name: "b", title: "B" },
                ],
                /"a" needs a title/,
            ],
            [
                [
                    { name: "a", title: "A" },
                    { name: "b", title: "B" },
                ],
                /exactly one base is the default, 0 are/,
            ],
            [
                [
                    { name: "a", title: "A", default: true },
                    { name: "b", title: "B", default: true },
                ],
                /exactly one base is the default, 2 are/,
            ],
        ];
        for (const [bases, problem] of cases) {
            expect(withBases(bases).join("\n"), JSON.stringify(bases)).toMatch(
                problem,
            );
        }
    });

    it("checks a non-default base's embeds and registry in an export (v1.8)", () => {
        const out = mkdtempSync(join(tmpdir(), "charts-bases-"));
        const write = (file: string, content: string) => {
            mkdirSync(dirname(join(out, file)), { recursive: true });
            writeFileSync(join(out, file), content);
        };
        const manifest = (ids: string[]) =>
            JSON.stringify({
                files: {},
                examples: ids.map((id) => ({
                    id,
                    files: [],
                    registry: [],
                    packages: [],
                    features: [],
                })),
            });
        const html = (base: string) =>
            `<html><head><meta name="robots" content="noindex"><script src="${base}x.js"></script></head></html>`;
        write(
            "project.json",
            JSON.stringify({
                ...site.project,
                frameworks: ["react"],
                registry: { namespace: "@fragiola" },
                bases: [
                    {
                        name: "primitives",
                        title: "Fragiola Primitives",
                        default: true,
                    },
                    { name: "base", title: "Base UI" },
                ],
            }),
        );
        write("examples.json", JSON.stringify(site.examples));
        write("docs/config.json", JSON.stringify({ sections: [] }));
        write("docs/index.mdx", site.pages.get("index") ?? "");
        write("embed/react/index.html", html("/charts/embed/react/"));
        write("embed/react/manifest.json", manifest(["a", "b"]));
        write(
            "r/index.json",
            JSON.stringify({ items: [{ name: "x" }, { name: "y" }] }),
        );
        const baseProblems = () =>
            validateExport(out, "/charts").filter((p) => /§5\.6|§7\)/.test(p));
        expect(baseProblems()).toEqual([
            "embed/react/base/index.html is missing (§5.6)",
            "embed/react/base/manifest.json is missing (§5.6)",
            "r/base/index.json is missing (§7)",
        ]);
        // built for the default base's path, a different example, an item missing
        write("embed/react/base/index.html", html("/charts/embed/react/"));
        write("embed/react/base/manifest.json", manifest(["a", "c"]));
        write("r/base/index.json", JSON.stringify({ items: [{ name: "x" }] }));
        expect(baseProblems()).toEqual([
            "embed/react/base/index.html was not built for /charts/embed/react/base/ (§5.6)",
            "embed/react/base/manifest.json: the example ids differ from embed/react/manifest.json's (§5.6)",
            "r/base/index.json: the item names differ from r/index.json's (§7)",
            "r/base/x.json is missing (§7)",
        ]);
        write("embed/react/base/index.html", html("/charts/embed/react/base/"));
        write("embed/react/base/manifest.json", manifest(["b", "a"]));
        write(
            "r/base/index.json",
            JSON.stringify({ items: [{ name: "y" }, { name: "x" }] }),
        );
        write("r/base/x.json", "{}");
        write("r/base/y.json", "{}");
        expect(baseProblems()).toEqual([]);
    });
});

describe("examples.json", () => {
    it("lists the categories of examples/shared as its levels", () => {
        expect(readExamplesSource().levels).toEqual(
            CATEGORIES.map((id) => ({ id, title: CATEGORY_TITLES[id] })),
        );
    });

    it("offers the five themes, in order, with their CSS", () => {
        expect(readExamplesSource().themes).toEqual([
            "light",
            "dark",
            "ide",
            "paper",
            "terminal",
        ]);
        expect(site.examples.themes.map((theme) => theme.name)).toEqual(
            THEMES.map((theme) => theme.name),
        );
        for (const theme of site.examples.themes) {
            expect(theme.file?.path).toBe(`_themes/${theme.name}.css`);
            expect(theme.file?.content).toContain(
                `[data-example-theme="${theme.name}"]`,
            );
        }
    });
});

describe("the landing", () => {
    const landing = () => site.pages.get("index") ?? "";
    const body = () => landing().replace(/^---[\s\S]*?\n---\n/, "");

    it("is titled after the project, in at most 60 characters", () => {
        const fields = frontmatter(landing());
        expect(fields.layout).toBe("landing");
        expect(fields.title?.startsWith("Charts — ")).toBe(true);
        expect([...(fields.title ?? "")].length).toBeLessThanOrEqual(60);
    });

    it("has one Hero whose actions go examples, the agent (/ai), then the docs", () => {
        expect(body().match(/<Hero\b/g)).toHaveLength(1);
        const hrefs = [
            ...(/<Hero[\s\S]*?\/>/.exec(body())?.[0] ?? "").matchAll(
                /href: "([^"]+)"/g,
            ),
        ].map((match) => match[1]);
        // no GitHub action: the site's header and footer link it (Tree's landing, #80)
        expect(hrefs).toHaveLength(3);
        expect(hrefs[0]).toBe("/examples");
        expect(hrefs[1]).toBe("/ai");
        expect(hrefs[2]).toMatch(/^\/docs\//);
        expect(body()).not.toMatch(/<Hero[\s\S]*?github\.com[\s\S]*?\/>/);
        expect(body()).toContain('{ label: "Set up your agent", href: "/ai"');
    });

    it("shows a top-level showcase example right after the Hero", () => {
        const afterHero =
            body()
                .split(/<Hero[\s\S]*?\/>/)[1]
                ?.trimStart() ?? "";
        expect(afterHero).toMatch(/^<Example\b[^>]*variant="showcase"/);
    });
});

describe("the sidebar", () => {
    // The information architecture of the guidelines (docs/site.md), Dockable's: Getting started,
    // Concepts, Guides, the API of the primitives, the API of the core, More.
    it("follows the guidelines' sections, and ends with the issues link", () => {
        expect(site.config.sections.map((section) => section.label)).toEqual([
            "Getting started",
            "Concepts",
            "Guides",
            "API: primitives (@fragiola/charts-react, @fragiola/charts-vue, @fragiola/charts-angular, @fragiola/charts-svelte)",
            "API: core (@fragiola/charts)",
            "More",
        ]);
        const more = site.config.sections.at(-1)?.pages ?? [];
        expect(more).toEqual([
            {
                label: "Found a problem?",
                href: "https://github.com/fragiola/charts/issues",
                external: true,
            },
        ]);
    });

    it("lists every page exactly once, and nothing that is not a page", () => {
        const paths = site.config.sections.flatMap((section) =>
            section.pages.flatMap((entry) =>
                "path" in entry ? [entry.path] : [],
            ),
        );
        expect(paths.length).toBeGreaterThan(55);
        expect(new Set(paths).size).toBe(paths.length);
        expect([...paths].sort()).toEqual(
            [...site.pages.keys()].filter((path) => path !== "index").sort(),
        );
    });

    it("starts with the pages a first user needs, in the guidelines' order", () => {
        expect(
            site.config.sections[0]?.pages.map((entry) =>
                "path" in entry ? entry.path : "",
            ),
        ).toEqual([
            "getting-started/introduction",
            "getting-started/installation",
            "getting-started/first-chart",
            "getting-started/sizing",
            "getting-started/accessible-names",
        ]);
    });

    it("has the guides the Issue names: accessibility, and AI and automation", () => {
        for (const path of [
            "guides/keyboard",
            "guides/data-table",
            "guides/forced-colors-and-reduced-motion",
            "guides/large-data",
            "guides/ai-and-automation",
        ]) {
            expect(site.pages.has(path), path).toBe(true);
        }
        // the renderer is the app's choice: the page that helps choose says so
        expect(site.pages.get("guides/large-data")).toMatch(
            /never switches renderer/,
        );
    });

    it("says the one package on the installation page", () => {
        const page = site.pages.get("getting-started/installation") ?? "";
        expect(page).toContain("pnpm add @fragiola/charts-react");
    });

    it("says what stays the app's: the size, the labels and the accessible name", () => {
        const page = site.pages.get("getting-started/first-chart") ?? "";
        expect(page).toMatch(/you give it a size/i);
        expect(page).toMatch(/Intl\.(NumberFormat|DateTimeFormat)/);
        expect(page).toMatch(/aria-label/);
        expect(page).toMatch(/tab stop/i);
    });

    it("lists no gap, limitation or missing feature on a public page", () => {
        for (const [path, source] of site.pages) {
            expect(source, path).not.toMatch(
                /\b(not (yet )?(implemented|supported)|known (limits|limitations|gaps)|limitations|coming soon|TODO)\b/i,
            );
        }
    });
});
