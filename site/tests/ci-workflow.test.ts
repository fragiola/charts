// The CI workflow's rules (guidelines repository.md#ci), each one a test: the jobs and when they
// run (a push to main runs only the www trigger), the Playwright image tied to the apps' pin, no
// browser install, no performance harness, no size or time gate; the release workflow's guards
// (this repository only, the `npm` environment, the tarball check); the actions of both, pinned by
// SHA at a Node 24 version; the changeset config's view of what a package ships; and the
// manifests' exact pins.
// The helpers from Pivot Table (fragiola/pivot-table, site/tests/ci-workflow.test.ts), same author
// and licence (itself from Query Builder's, Calendar's and Flow's).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, matchesGlob, relative } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const WORKFLOW = ".github/workflows/ci.yml";

/** The apps whose Playwright version the E2E image follows: every one with a Playwright suite. */
const PLAYWRIGHT_APPS = [
    "apps/playground",
    "apps/perf",
    "examples/shared",
    "examples/react",
    "examples/vue",
    "examples/angular",
    "examples/svelte",
];

/** The `@playwright/test` versions the apps pin (an app that does not exist pins none). */
function playwrightVersions(): Set<string> {
    return new Set(
        PLAYWRIGHT_APPS.filter((dir) =>
            existsSync(join(root, dir, "package.json")),
        )
            .map(
                (dir) =>
                    (
                        JSON.parse(read(`${dir}/package.json`)) as {
                            devDependencies?: Record<string, string>;
                        }
                    ).devDependencies?.["@playwright/test"],
            )
            .filter((version): version is string => version !== undefined),
    );
}

/**
 * What is wrong with a workflow (guidelines repository.md#ci): a browser install, or a Playwright
 * image whose tag is not the version the apps pin. A workflow without Playwright jobs is fine.
 */
function workflowProblems(
    workflow: string,
    versions: ReadonlySet<string>,
): string[] {
    const problems: string[] = [];
    if (workflow.includes("playwright install")) {
        problems.push("installs Playwright's browsers (`playwright install`)");
    }
    const images = [
        ...workflow.matchAll(
            /mcr\.microsoft\.com\/playwright:v([\d.]+)-noble/g,
        ),
    ].map((match) => match[1] ?? "");
    for (const tag of new Set(images)) {
        if (!versions.has(tag)) {
            problems.push(`runs Playwright's image v${tag}, which no app pins`);
        }
    }
    if (images.length > 0 && versions.size !== 1) {
        problems.push(
            `the apps pin ${versions.size} Playwright versions, not one`,
        );
    }
    return problems;
}

/** The workflow's top-level `on:` events. */
function triggers(source: string): string[] {
    const block = /^on:\n((?:[ \t]+.*\n|\n)*)/m.exec(source)?.[1] ?? "";
    return [...block.matchAll(/^ {2}([a-z_]+):/gm)].flatMap((match) =>
        match[1] === undefined ? [] : [match[1]],
    );
}

/** One job's body, by id. */
function job(source: string, id: string): string {
    return (
        new RegExp(`\\n  ${id}:\\n((?:    .*\\n|\\n)+)`).exec(
            `${source}\n`,
        )?.[1] ?? ""
    );
}

/** A job's own condition (its top-level `if`), when it has one. */
function jobIf(body: string): string | undefined {
    return /^ {4}if: (.+)$/m.exec(body)?.[1]?.trim();
}

/** The jobs a job needs. */
function jobNeeds(body: string): string[] {
    return (/^ {4}needs: (.+)$/m.exec(body)?.[1] ?? "")
        .replace(/[[\]]/g, "")
        .split(",")
        .map((need) => need.trim())
        .filter((need) => need !== "");
}

/** The workflow's job ids, in order. */
function jobIds(source: string): string[] {
    const block = source.slice(source.search(/^jobs:\n/m));
    return [...block.matchAll(/^ {2}([\w-]+):$/gm)].map(([, id]) => id ?? "");
}

/** A job's `run` and named steps, in order. */
function steps(body: string): string[] {
    return [...body.matchAll(/^ {6}- (?:run|name): (.+)$/gm)].map(
        ([, step]) => step ?? "",
    );
}

/**
 * The first major of each action the workflows use that runs on Node 24 (`runs.using: node24` in
 * its action.yml): below it the runner warns that Node 20 is deprecated. An action missing here
 * is a problem until its Node 24 major is checked and added.
 */
const NODE_24_MAJORS: Readonly<Record<string, number>> = {
    "actions/checkout": 5,
    "actions/setup-node": 5,
    "actions/upload-artifact": 6,
    "changesets/action": 2,
    "pnpm/action-setup": 5,
};

/** What is wrong with a workflow's actions: a `uses` not pinned by commit SHA with a `# vN.N.N`
 * comment, or one whose version runs on Node 20 or older. */
function actionProblems(workflow: string): string[] {
    const problems: string[] = [];
    for (const [, uses = ""] of workflow.matchAll(/^\s*(?:- )?uses: (.+)$/gm)) {
        const pin =
            /^([\w.-]+\/[\w.-]+)(?:\/[\w./-]+)?@[0-9a-f]{40} # v(\d+)\.\d+\.\d+$/.exec(
                uses.trim(),
            );
        if (pin === null) {
            problems.push(
                `${uses.trim()} is not pinned by SHA with a # vN.N.N comment`,
            );
            continue;
        }
        const [, action = "", major = ""] = pin;
        const node24 = NODE_24_MAJORS[action];
        if (node24 === undefined) {
            problems.push(`${action} has no known Node 24 major`);
        } else if (Number(major) < node24) {
            problems.push(
                `${action} v${major} runs below Node 24 (v${node24}+)`,
            );
        }
    }
    return problems;
}

/** The manifests of the workspace: the root, the site, and every package, app and example. */
function manifests(): string[] {
    const dirs = [".", "site"];
    for (const folder of ["packages", "apps", "fixtures", "examples"]) {
        if (!existsSync(join(root, folder))) continue;
        for (const entry of readdirSync(join(root, folder), {
            withFileTypes: true,
        })) {
            const dir = `${folder}/${entry.name}`;
            if (existsSync(join(root, dir, "package.json"))) dirs.push(dir);
        }
    }
    return dirs;
}

// The E2E jobs run in Playwright's image instead of installing the browsers: its browsers are the
// ones of its version, so the tag follows @playwright/test.
describe("the CI workflow", () => {
    it("has the project jobs, in order, the www trigger last, and no release or perf job", () => {
        const workflow = read(WORKFLOW);
        expect(jobIds(workflow)).toEqual([
            "checks",
            "package",
            "changesets",
            "changes",
            "e2e-playground",
            "e2e-examples",
            "site-export",
            "trigger-www-build",
        ]);
        expect(workflow).not.toMatch(/run: .*\bperf\b/);
    });

    it("releases from this repository only, checking the tarballs it publishes (docs/releasing.md)", () => {
        expect(readdirSync(join(root, ".github/workflows")).sort()).toEqual([
            "ci.yml",
            "release.yml",
        ]);
        const release = read(".github/workflows/release.yml");
        expect(release).toContain("if: github.repository == 'fragiola/charts'");
        expect(release).toContain('run: pnpm --filter "./packages/*" build');
        expect(release).toContain('node scripts/check-package.ts --tarballs "');
        // npm trusts the publisher by this filename and this environment
        expect(release).toMatch(/^ {4}environment: npm$/m);
        expect(release).toMatch(/^permissions: \{\}$/m);
        expect(release).not.toMatch(/run: pnpm (?:perf|bench|size)\b/);
        const scripts = (
            JSON.parse(read("package.json")) as {
                scripts: Record<string, string>;
            }
        ).scripts;
        expect(scripts["release:version"]).toBe("changeset version");
    });

    it("runs on pull requests, manual runs and pushes to main", () => {
        const workflow = read(WORKFLOW);
        expect(triggers(workflow)).toEqual([
            "pull_request",
            "push",
            "workflow_dispatch",
        ]);
        expect(workflow).toMatch(/^ {2}push:\n {4}branches: \[main\]\n/m);
        expect(
            triggers(
                "on:\n  pull_request:\n  push:\n    branches: [main]\n\njobs:\n",
            ),
        ).toEqual(["pull_request", "push"]);
    });

    it("runs only the www trigger on a push to main: every other job skips it", () => {
        const workflow = read(WORKFLOW);
        const skips = (condition: string | undefined) =>
            condition === "github.event_name != 'push'" ||
            condition?.startsWith("github.event_name == 'pull_request' &&") ===
                true;
        const ids = jobIds(workflow);
        for (const id of ids) {
            const body = job(workflow, id);
            const condition = jobIf(body);
            if (id === "trigger-www-build") {
                expect(condition).toBe(
                    "github.event_name == 'push' && github.ref == 'refs/heads/main'",
                );
                continue;
            }
            // skipped on a push itself, or needs a job that is (a skipped need skips it, as long
            // as the job's own condition does not override it with always() and the like)
            const needs = jobNeeds(body);
            const skipsPush = skips(condition);
            const needsOne = needs.some((need) =>
                skips(jobIf(job(workflow, need))),
            );
            expect(skipsPush || needsOne, `${id} runs on a push`).toBe(true);
            if (!skipsPush) {
                expect(condition ?? "", id).not.toMatch(
                    /always\(\)|cancelled\(\)|failure\(\)/,
                );
            }
        }
        // a job condition is one line: a block scalar would hide it from the check
        expect(workflow).not.toMatch(/^ {4}if: [>|]/m);
        expect(jobIf("    if: x\n    needs: [a, b]\n")).toBe("x");
        expect(jobNeeds("    if: x\n    needs: [a, b]\n")).toEqual(["a", "b"]);
        expect(jobNeeds("    needs: a\n")).toEqual(["a"]);
    });

    it("dispatches project-updated to www with the charts slug, skipped without the secret", () => {
        const trigger = job(read(WORKFLOW), "trigger-www-build");
        expect(trigger).toContain("name: Trigger www build");
        expect(trigger).toContain("gh api repos/fragiola/www/dispatches");
        expect(trigger).toContain("-f event_type=project-updated");
        expect(trigger).toContain('-f "client_payload[slug]=charts"');
        expect(trigger).toContain(
            // biome-ignore lint/suspicious/noTemplateCurlyInString: the workflow's expression
            "WWW_DISPATCH_TOKEN: ${{ secrets.WWW_DISPATCH_TOKEN }}",
        );
        expect(trigger).toContain("if: env.WWW_DISPATCH_TOKEN != ''");
        // the token reaches only the dispatch step's gh, never a checkout or an install
        expect(trigger).not.toContain("actions/checkout");
        expect(trigger).not.toContain("pnpm");
    });

    it("runs the playground's and the examples' E2E jobs in Playwright's image, as user 1001", () => {
        const workflow = read(WORKFLOW);
        for (const id of ["e2e-playground", "e2e-examples"]) {
            const body = job(workflow, id);
            expect(body, id).toMatch(
                /container:\n\s+image: mcr\.microsoft\.com\/playwright:v[\d.]+-noble\n\s+options: --user 1001/,
            );
            expect(body, id).toContain("needs: changes");
            expect(body, id).not.toMatch(/shard/i);
        }
        expect(job(workflow, "e2e-playground")).toContain(
            "run: pnpm --filter playground run e2e",
        );
        expect(job(workflow, "e2e-examples")).toContain(
            // biome-ignore lint/suspicious/noTemplateCurlyInString: the workflow's expression
            "run: pnpm --filter examples-${{ matrix.framework }} run e2e",
        );
    });

    it("runs the E2E jobs in the image of the Playwright every app pins, and installs no browser", () => {
        const pinned = playwrightVersions();
        // the playground, the perf harness, the shared specs and the examples app: one version
        expect(pinned.size, [...pinned].join(", ")).toBe(1);
        expect(workflowProblems(read(WORKFLOW), pinned)).toEqual([]);
        for (const dir of PLAYWRIGHT_APPS) {
            expect(
                (
                    JSON.parse(read(`${dir}/package.json`)) as {
                        devDependencies?: Record<string, string>;
                    }
                ).devDependencies?.["@playwright/test"],
                dir,
            ).toBeDefined();
        }
    });

    it("accepts a workflow without Playwright jobs", () => {
        expect(
            workflowProblems("jobs:\n  checks:\n    steps: []\n", new Set()),
        ).toEqual([]);
    });

    it("fails on `playwright install`", () => {
        expect(
            workflowProblems(
                "      - run: pnpm exec playwright install --with-deps chromium\n",
                new Set(),
            ),
        ).toEqual(["installs Playwright's browsers (`playwright install`)"]);
    });

    it("fails on an image whose tag no app pins", () => {
        const workflow =
            "    container:\n      image: mcr.microsoft.com/playwright:v1.60.0-noble\n";
        expect(workflowProblems(workflow, new Set(["1.65.1"]))).toEqual([
            "runs Playwright's image v1.60.0, which no app pins",
        ]);
        expect(workflowProblems(workflow, new Set(["1.60.0"]))).toEqual([]);
    });

    it("checks, typechecks, tests and builds, with no size, bench or perf step and no gate", () => {
        const workflow = read(WORKFLOW);
        const checks = job(workflow, "checks");
        expect(steps(checks)).toEqual([
            "pnpm install --frozen-lockfile",
            "pnpm check",
            "pnpm typecheck",
            "pnpm test",
            "pnpm build",
        ]);
        expect(checks).not.toContain("continue-on-error");
        expect(workflow).not.toMatch(/run: pnpm (?:perf|bench|size)\b/);
        expect(existsSync(join(root, "size-budgets.json"))).toBe(false);
    });

    it("lints the packed packages, and asks a changeset of a pull request that is not the release's", () => {
        const workflow = read(WORKFLOW);
        expect(job(workflow, "package")).toContain("- run: pnpm check:package");
        const changesets = job(workflow, "changesets");
        expect(changesets).toContain(
            "if: github.event_name == 'pull_request' && !startsWith(github.head_ref, 'changeset-release/')",
        );
        expect(changesets).toContain(
            'run: pnpm changeset status --since="origin/$BASE_REF"',
        );
        expect(changesets).toContain("fetch-depth: 0");
    });

    it("selects the E2E suites from the diff against the pull request's base", () => {
        const changes = job(read(WORKFLOW), "changes");
        expect(changes).toContain("fetch-depth: 2");
        expect(changes).toContain("node scripts/e2e-suites.ts --diff HEAD^1");
        expect(changes).toContain("node scripts/e2e-suites.ts --all");
    });

    it("exports the site the way www builds it", () => {
        const body = job(read(WORKFLOW), "site-export");
        expect(body).toContain("name: Site export");
        expect(body).toContain(
            '- run: pnpm site:export --base /charts --out "$RUNNER_TEMP/site-export"',
        );
    });
});

describe("the workflows' actions", () => {
    it("pin every action by SHA, at a version that runs on Node 24, one version per action", () => {
        const versions = new Map<string, Set<string>>();
        for (const file of ["ci.yml", "release.yml"]) {
            const workflow = read(`.github/workflows/${file}`);
            expect(actionProblems(workflow), file).toEqual([]);
            for (const [, action = "", version = ""] of workflow.matchAll(
                /uses: ([\w.-]+\/[\w.-]+)\S*@(\S+ # \S+)$/gm,
            )) {
                versions.set(
                    action,
                    (versions.get(action) ?? new Set()).add(version),
                );
            }
        }
        for (const [action, pins] of versions) {
            expect([...pins], action).toHaveLength(1);
        }
    });

    it("fails on a tag, a missing comment, a Node 20 major or an unknown action", () => {
        const sha = "0123456789abcdef0123456789abcdef01234567";
        expect(
            actionProblems(
                [
                    "      - uses: actions/checkout@v7",
                    `      - uses: actions/setup-node@${sha}`,
                    `      - uses: actions/checkout@${sha} # v4.4.0`,
                    `        uses: example/action@${sha} # v1.0.0`,
                    `        uses: changesets/action/pack@${sha} # v2.1.2`,
                    `      - uses: actions/upload-artifact@${sha} # v6.0.0`,
                ].join("\n"),
            ),
        ).toEqual([
            "actions/checkout@v7 is not pinned by SHA with a # vN.N.N comment",
            `actions/setup-node@${sha} is not pinned by SHA with a # vN.N.N comment`,
            "actions/checkout v4 runs below Node 24 (v5+)",
            "example/action has no known Node 24 major",
        ]);
    });
});

/** The files of a package that its build reads by name (outside `src`). */
const BUILD_CONFIGS = [
    "ng-package.json",
    "svelte.config.js",
    "tsdown.config.ts",
    "tsconfig.build.json",
];

/** A package's files, relative to it, without `node_modules` and `dist`. */
function packageFiles(dir: string): string[] {
    return readdirSync(join(root, dir), {
        recursive: true,
        withFileTypes: true,
    })
        .filter((entry) => entry.isFile())
        .map((entry) =>
            relative(
                join(root, dir),
                join(entry.parentPath, entry.name),
            ).replaceAll("\\", "/"),
        )
        .filter(
            (file) =>
                !/^(?:node_modules|dist)\//.test(file) &&
                !file.includes("/node_modules/"),
        );
}

/**
 * The files of a package that change what it ships: its build configs and every file of a `files`
 * entry (`dist` is built, not kept; `CHANGELOG.md` is written by `changeset version` itself).
 * Changesets matches them, relative to the package, against
 * `changedFilePatterns`.
 */
function shippedFiles(dir: string): string[] {
    const files = packageFiles(dir);
    const entries = (
        (JSON.parse(read(`${dir}/package.json`)) as { files?: string[] })
            .files ?? []
    ).filter(
        (entry) =>
            !entry.startsWith("!") &&
            entry !== "dist" &&
            entry !== "CHANGELOG.md",
    );
    return files.filter(
        (file) =>
            BUILD_CONFIGS.includes(basename(file)) ||
            file === "package.json" ||
            entries.some(
                (entry) => file === entry || file.startsWith(`${entry}/`),
            ),
    );
}

/** The files no pattern matches (negated patterns are not used here). */
function unmatched(
    files: readonly string[],
    patterns: readonly string[],
): string[] {
    return files.filter(
        (file) => !patterns.some((pattern) => matchesGlob(file, pattern)),
    );
}

describe("the changeset config", () => {
    it("sees every file a package's build reads or ships (changedFilePatterns)", () => {
        const patterns = (
            JSON.parse(read(".changeset/config.json")) as {
                changedFilePatterns: string[];
            }
        ).changedFilePatterns;
        const packages = readdirSync(join(root, "packages")).map(
            (name) => `packages/${name}`,
        );
        const seen = new Set<string>();
        for (const dir of packages) {
            const files = shippedFiles(dir);
            for (const file of files) seen.add(basename(file));
            expect(unmatched(files, patterns), dir).toEqual([]);
        }
        // the build configs of tsdown (core, React, Vue), ng-packagr (Angular) and svelte-package
        for (const config of BUILD_CONFIGS)
            expect(seen, config).toContain(config);
        expect(
            packageFiles("packages/angular").filter((file) =>
                file.endsWith("ng-package.json"),
            ),
        ).toHaveLength(5);
    });

    it("fails on a build config no pattern matches", () => {
        expect(
            unmatched(
                [
                    "ng-package.json",
                    "canvas/ng-package.json",
                    "svelte.config.js",
                    "src/index.ts",
                ],
                ["src/**", "ng-package.json"],
            ),
        ).toEqual(["canvas/ng-package.json", "svelte.config.js"]);
        expect(
            unmatched(
                ["ng-package.json", "webgl/ng-package.json"],
                ["**/ng-package.json"],
            ),
        ).toEqual([]);
    });
});

describe("the manifests", () => {
    it("pin every dependency to an exact version", () => {
        for (const dir of manifests()) {
            const json = JSON.parse(read(`${dir}/package.json`)) as Record<
                string,
                Record<string, string> | undefined
            >;
            for (const field of ["dependencies", "devDependencies"]) {
                for (const [name, version] of Object.entries(
                    json[field] ?? {},
                )) {
                    expect(
                        version === "workspace:*" ||
                            /^\d+\.\d+\.\d+$/.test(version),
                        `${dir}: ${name}@${version}`,
                    ).toBe(true);
                }
            }
        }
    });
});
