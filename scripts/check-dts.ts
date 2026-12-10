// From Query Builder (fragiola/query-builder, scripts/check-dts.ts), itself from Calendar
// (fragiola/calendar), itself from Dockable (fragiola/dockable, scripts/check-dts.ts), same author
// and licence. Fails when a package's built declarations (`packages/*/dist/**/*.d.ts`) use `any`:
// the public types are typed end to end. And (this repository's) when they declare a type that
// no entry exports: a type a public signature names is one an app can name.
// Run by `pnpm build`, after the packages built.
//
// The Svelte package is not bundled (`@sveltejs/package`: one declaration file per source file),
// so its internal modules' declarations are there too: what it must export is what its entries'
// declarations reach (`unexportedReached`), not every declaration of every file.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

const root = join(import.meta.dirname, "..");

function listFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? listFiles(path) : [path];
    });
}

/** Declaration text with comments and string literals blanked out, so only types are scanned. */
export function codeOnly(source: string): string {
    return source.replace(
        /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g,
        (match) => (match.startsWith("/") ? "" : '""'),
    );
}

/**
 * The Angular compiler's own metadata on a compiled class (`static ɵfac`, `static ɵdir`, …): it
 * names a generic directive with `any` (`ɵɵDirectiveDeclaration<DockableTab<any>, …>`), and no
 * consumer types anything with it.
 */
const ANGULAR_METADATA = /^\s*static\s+ɵ(?:fac|dir|cmp|mod|inj|prov|pipe)\s*:/;

/**
 * The member svelte2tsx writes in every component's declarations for `bind:` checking
 * (`z_$$bindings?: ReturnType<__sveltets_Render<any>['bindings']>`): no consumer types anything
 * with it.
 */
const SVELTE_BINDINGS = /^\s*z_\$\$bindings\?:/;

/** The lines of a declaration file that use `any`. */
export function anyUses(source: string): string[] {
    return codeOnly(source)
        .split("\n")
        .filter((line) => !ANGULAR_METADATA.test(line))
        .filter((line) => !SVELTE_BINDINGS.test(line))
        .filter((line) => /(?<![\w$])any(?![\w$])/.test(line))
        .map((line) => line.trim());
}

/**
 * The entries of a package: `dist/<entry>.d.ts`. Every other declaration file is a shared chunk.
 * A package built by ng-packagr names its one declaration file after itself
 * (`dist/types/fragiola-charts-angular.d.ts`): its entries are the `types` of its `exports`.
 */
const ENTRIES = ["index", "canvas", "webgl", "worker", "format", "export"].map(
    (entry) => `${entry}.d.ts`,
);

/** The declaration files a package's `exports` name (`./dist/types/x.d.ts`: `types/x.d.ts`). */
export function exportedTypes(manifest: { exports?: unknown }): string[] {
    const found = new Set<string>();
    const visit = (value: unknown, key?: string) => {
        if (typeof value === "string") {
            if (key === "types" && value.startsWith("./dist/")) {
                found.add(value.slice("./dist/".length));
            }
            return;
        }
        if (value && typeof value === "object") {
            for (const [name, inner] of Object.entries(value)) {
                visit(inner, name);
            }
        }
    };
    visit(manifest.exports);
    return [...found];
}

const DECLARED =
    /^(export\s+)?(?:declare\s+)?(?:interface|type|class|function|const|enum)\s+([A-Za-z_$][\w$]*)/gm;

/** The names of a specifier list (`a as B, type C`): what it takes (`a`, `C`) or gives (`B`, `C`). */
function listed(list: string, side: "taken" | "given"): string[] {
    return list
        .split(",")
        .map((raw) => raw.trim().replace(/^type\s+/, ""))
        .filter((raw) => raw.length > 0)
        .map((raw) => {
            const [taken = "", given = taken] = raw.split(/\s+as\s+/);
            return side === "taken" ? taken : given;
        });
}

/**
 * The names an entry's declaration file makes public: its exported declarations, its export
 * lists (a declaration exported under an alias by both names), and the members of a namespace it exports (`export * as Chart`: `Chart.Area` is
 * `ChartArea`).
 */
export function publicNames(entry: string): string[] {
    const source = codeOnly(entry);
    const names = new Set<string>();
    for (const [, exported, name] of source.matchAll(DECLARED)) {
        if (exported && name) names.add(name);
    }
    const namespaces = new Map<string, string[]>();
    for (const [, name = "", body = ""] of source.matchAll(
        /^declare namespace (\w+) \{([\s\S]*?)^\}/gm,
    )) {
        namespaces.set(
            name,
            [...body.matchAll(/export \{([^}]*)\}/g)].flatMap(([, list = ""]) =>
                listed(list, "taken"),
            ),
        );
    }
    for (const [, list = ""] of source.matchAll(
        /^export (?:type )?\{([^}]*)\}/gm,
    )) {
        for (const name of listed(list, "given")) names.add(name);
        for (const name of listed(list, "taken")) {
            const members = namespaces.get(name);
            // a declaration exported under another name (`bindAttributes as ɵbindAttributes`)
            // is public too; a namespace by its members
            if (!members) names.add(name);
            for (const member of members ?? []) names.add(member);
        }
    }
    return [...names];
}

/** Every declaration of a declaration file, exported or not (a bundler's `Name$1` is `Name`). */
export function declaredNames(source: string): string[] {
    return [...codeOnly(source).matchAll(DECLARED)].map(([, , name = ""]) =>
        name.replace(/\$\d+$/, ""),
    );
}

/**
 * Declarations that may stay local: they only shape another exported type, and nobody names
 * them. Everything else a public signature names is exported, so an app can name it too.
 */
const LOCAL_HELPERS = new Set([
    // the mapped types `FromSchema` is made of
    "Simplify",
    "KnownKey",
    "ObjectFrom",
    "TupleFrom",
    // the argument list of `engine.run`, `can` and `check`
    "ActionArgs",
    // a member of `TypedChart`: a component of its props
    "Part",
]);

/** A part's own props: named through its exported `Chart…Props`, which adds the common ones. */
const OWN_PROPS = /^Chart\w+OwnProps$/;

/**
 * The declarations of a package's built types that no entry exports. The bundler keeps only
 * what an exported declaration reaches, so each one is a type a public signature names and an
 * app cannot. `inherited` are the public names of a package the entries re-export whole.
 */
export function unexportedNames(
    files: ReadonlyMap<string, string>,
    inherited: readonly string[] = [],
    entries: readonly string[] = ENTRIES,
): string[] {
    const exported = new Set(inherited);
    for (const [file, source] of files) {
        if (!entries.includes(file)) continue;
        for (const name of publicNames(source)) exported.add(name);
    }
    const problems: string[] = [];
    for (const [file, source] of files) {
        for (const name of declaredNames(source)) {
            if (exported.has(name)) continue;
            if (LOCAL_HELPERS.has(name) || OWN_PROPS.test(name)) continue;
            problems.push(`${file}: ${name}`);
        }
    }
    return problems;
}

/**
 * What svelte2tsx declares in every component's declaration file to type it
 * (`declare function $$render`, `declare class __sveltets_Render`, `interface
 * $$IsomorphicComponent`): the component's type is its exported default and its props.
 */
const SVELTE_INTERNALS = new Set([
    "$$render",
    "__sveltets_Render",
    "$$IsomorphicComponent",
]);

/** A declaration file's source with its comments removed, its strings kept (import paths). */
function withoutComments(source: string): string {
    return source.replace(
        /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g,
        (match) => (match.startsWith("/") ? "" : match),
    );
}

/** Where a declaration is: its file and its name there. */
interface DeclarationKey {
    readonly file: string;
    readonly name: string;
}

/** A declaration file of an unbundled package, read for `unexportedReached`. */
interface ModuleFile {
    /** each top-level declaration's text, by name (overloads and a value with its type joined) */
    readonly declarations: Map<string, string>;
    /** each import, by its local name: from which file, by which name (`default`) */
    readonly imports: Map<string, DeclarationKey>;
    /** each export, by its exported name: the file and name it is (a local one: this file) */
    readonly exports: Map<string, DeclarationKey>;
    /** `export * as Name from "./x"`: the namespace's file, by its name */
    readonly namespaces: Map<string, string>;
}

/** The declaration file an import specifier names, relative to `from` (`./x.svelte`, `./x.js`). */
export function declarationFileOf(
    from: string,
    specifier: string,
    files: ReadonlySet<string>,
): string | undefined {
    if (!specifier.startsWith(".")) return undefined;
    const base = normalize(join(dirname(from), specifier));
    const stem = base.replace(/\.js$/, "");
    return [`${stem}.d.ts`, `${base}.d.ts`, join(stem, "index.d.ts")].find(
        (candidate) => files.has(candidate),
    );
}

/** The names of an import or export list, each as `[local, imported]` (`a as B`: `[B, a]`). */
function pairs(list: string): [string, string][] {
    return list
        .split(",")
        .map((raw) => raw.trim().replace(/^type\s+/, ""))
        .filter((raw) => raw.length > 0)
        .map((raw) => {
            const [taken = "", given = taken] = raw.split(/\s+as\s+/);
            return [given, taken];
        });
}

function readModule(
    file: string,
    source: string,
    files: ReadonlySet<string>,
): ModuleFile {
    const code = withoutComments(source);
    const declarations = new Map<string, string>();
    const imports = new Map<string, DeclarationKey>();
    const exports = new Map<string, DeclarationKey>();
    const namespaces = new Map<string, string>();
    // a top-level statement starts at the line's start: its text runs to the next one's
    const statements = code.split(/\n(?=[^\s}\])])/);
    for (const statement of statements) {
        const declared =
            /^(export\s+)?(?:declare\s+)?(?:interface|type|class|function|const|let|enum)\s+([A-Za-z_$][\w$]*)/.exec(
                statement,
            );
        if (declared?.[2]) {
            const name = declared[2];
            declarations.set(
                name,
                `${declarations.get(name) ?? ""}\n${statement}`,
            );
            if (declared[1]) exports.set(name, { file, name });
            continue;
        }
        const imported =
            /^import\s+(?:type\s+)?(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*["']([^"']+)["']/.exec(
                statement,
            );
        if (imported) {
            const target = declarationFileOf(file, imported[3] ?? "", files);
            if (target === undefined) continue;
            if (imported[1]) {
                imports.set(imported[1], { file: target, name: "default" });
            }
            for (const [local, name] of pairs(imported[2] ?? "")) {
                imports.set(local, { file: target, name });
            }
            continue;
        }
        const listed =
            /^export\s+(?:type\s+)?\{([^}]*)\}(?:\s*from\s*["']([^"']+)["'])?/.exec(
                statement,
            );
        if (listed) {
            const target =
                listed[2] === undefined
                    ? file
                    : declarationFileOf(file, listed[2], files);
            if (target === undefined) continue;
            for (const [given, taken] of pairs(listed[1] ?? "")) {
                exports.set(given, { file: target, name: taken });
            }
            continue;
        }
        const namespace =
            /^export\s+\*\s+as\s+(\w+)\s+from\s*["']([^"']+)["']/.exec(
                statement,
            );
        if (namespace?.[1]) {
            const target = declarationFileOf(file, namespace[2] ?? "", files);
            if (target !== undefined) namespaces.set(namespace[1], target);
            continue;
        }
        const byDefault = /^export\s+default\s+([A-Za-z_$][\w$]*)\s*;/.exec(
            statement,
        );
        if (byDefault?.[1]) {
            exports.set("default", { file, name: byDefault[1] });
        }
    }
    return { declarations, imports, exports, namespaces };
}

/**
 * The declarations of an unbundled package's types (one declaration file per source file) that a
 * public declaration reaches but no entry exports: what a public signature names and an app
 * cannot. A declaration only its own file uses is the module's business. Read from the entries:
 * every name they export (through `export … from`, `export * as`, `export default`), then every
 * declaration those name, in their files or imported from another, transitively.
 */
export function unexportedReached(
    files: ReadonlyMap<string, string>,
    entries: readonly string[],
): string[] {
    const names = new Set(files.keys());
    const modules = new Map(
        [...files].map(([file, source]) => [
            file,
            readModule(file, source, names),
        ]),
    );
    const keyOf = (key: DeclarationKey) => `${key.file}: ${key.name}`;
    /** The declaration a name is in a file: its own, or the one it imports or re-exports. */
    const resolve = (
        key: DeclarationKey,
        seen = new Set<string>(),
    ): DeclarationKey | undefined => {
        if (seen.has(keyOf(key))) return undefined;
        seen.add(keyOf(key));
        const module = modules.get(key.file);
        if (!module) return undefined;
        if (key.name !== "default" && module.declarations.has(key.name)) {
            return key;
        }
        const next =
            module.imports.get(key.name) ?? module.exports.get(key.name);
        return next && keyOf(next) !== keyOf(key)
            ? resolve(next, seen)
            : undefined;
    };
    const exported = new Set<string>();
    const reached: DeclarationKey[] = [];
    const exportsOf = (file: string, seen = new Set<string>()) => {
        if (seen.has(file)) return;
        seen.add(file);
        const module = modules.get(file);
        if (!module) return;
        for (const [, key] of module.exports) {
            const found = resolve(key);
            if (found && !exported.has(keyOf(found))) {
                exported.add(keyOf(found));
                reached.push(found);
            }
        }
        for (const [, namespace] of module.namespaces) {
            exportsOf(namespace, seen);
        }
    };
    for (const entry of entries) exportsOf(entry);
    const problems: string[] = [];
    const visited = new Set(exported);
    for (let index = 0; index < reached.length; index++) {
        const key = reached[index] as DeclarationKey;
        const text = codeOnly(
            modules.get(key.file)?.declarations.get(key.name) ?? "",
        );
        for (const [token] of text.matchAll(/[A-Za-z_$][\w$]*/g)) {
            if (token === key.name) continue;
            const found = resolve({ file: key.file, name: token });
            if (!found || visited.has(keyOf(found))) continue;
            visited.add(keyOf(found));
            reached.push(found);
            if (
                SVELTE_INTERNALS.has(found.name) ||
                LOCAL_HELPERS.has(found.name) ||
                OWN_PROPS.test(found.name)
            ) {
                continue;
            }
            problems.push(keyOf(found));
        }
    }
    return problems;
}

function main() {
    const problems: string[] = [];
    const unexported: string[] = [];
    let inherited: string[] = [];
    // the core first: the adapters re-export it whole
    const packages = readdirSync(join(root, "packages")).sort(
        (a, b) => Number(b === "core") - Number(a === "core"),
    );
    for (const pkg of packages) {
        const dist = join(root, "packages", pkg, "dist");
        if (!existsSync(dist)) {
            problems.push(`packages/${pkg}: not built (no dist)`);
            continue;
        }
        const files = new Map<string, string>();
        for (const file of listFiles(dist).filter((f) => f.endsWith(".d.ts"))) {
            const source = readFileSync(file, "utf8");
            files.set(file.slice(dist.length + 1), source);
            for (const line of anyUses(source)) {
                problems.push(`${file.slice(root.length + 1)}: ${line}`);
            }
        }
        const manifest = JSON.parse(
            readFileSync(join(root, "packages", pkg, "package.json"), "utf8"),
        ) as { exports?: unknown; svelte?: string };
        const entries = exportedTypes(manifest);
        for (const problem of manifest.svelte === undefined
            ? unexportedNames(
                  files,
                  inherited,
                  entries.length > 0 ? entries : ENTRIES,
              )
            : unexportedReached(files, entries)) {
            unexported.push(`packages/${pkg}/dist/${problem}`);
        }
        if (pkg === "core") {
            inherited = [...files]
                .filter(([file]) => ENTRIES.includes(file))
                .flatMap(([, source]) => publicNames(source));
        }
    }
    if (problems.length > 0) {
        console.error(
            `The public declarations use \`any\`:\n${problems.join("\n")}`,
        );
    }
    if (unexported.length > 0) {
        console.error(
            `A public signature names a type no entry exports:\n${unexported.join("\n")}`,
        );
    }
    if (problems.length > 0 || unexported.length > 0) {
        process.exit(1);
    }
    console.log(
        "check-dts: no `any` in the built declarations, and every type they name is exported",
    );
}

// only when run, not when a test imports it (`import.meta.main` holds through a symlinked path)
if (import.meta.main) {
    main();
}
