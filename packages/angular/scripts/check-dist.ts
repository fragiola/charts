// From Flow (fragiola/flow, packages/angular/scripts/check-dist.ts, itself Data Grid's), same
// author and licence. After `ng-packagr` built `dist`: the package is packed from its own folder
// (`files: ["dist", …]`, the published exports in `publishConfig.exports`, as every package of the
// repo), so the manifest ng-packagr writes into `dist` (and its `.npmignore`) is not the published
// one, and its copies of the README and the licence would be packed twice. They go, and the
// bundles are checked: they import nothing at run time but Angular's core, the charts core and the
// package itself.
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const dist = join(import.meta.dirname, "..", "dist");

/** The bare specifiers a bundle imports. */
export function importsOf(source: string): string[] {
    return [
        ...source.matchAll(/(?:from\s*|import\s*\(\s*)["']([^"'.][^"']*)["']/g),
    ].map(([, specifier]) => specifier ?? "");
}

/** The opt-in entries: ng-packagr's secondary entries, each the core's subpath mirrored. */
export const ENTRIES = ["canvas", "webgl", "worker", "format", "export"];

const ALLOWED = new RegExp(
    `^(@angular/core|@fragiola/charts(/(${ENTRIES.join("|")}))?|@fragiola/charts-angular)$`,
);

function main() {
    for (const file of ["package.json", ".npmignore", "README.md", "LICENSE"]) {
        rmSync(join(dist, file), { force: true });
    }
    for (const folder of ENTRIES) {
        rmSync(join(dist, folder), { recursive: true, force: true });
    }
    const folder = join(dist, "fesm2022");
    for (const name of readdirSync(folder).filter((file) =>
        file.endsWith(".mjs"),
    )) {
        for (const specifier of importsOf(
            readFileSync(join(folder, name), "utf8"),
        )) {
            if (!ALLOWED.test(specifier)) {
                throw new Error(`dist/fesm2022/${name} imports ${specifier}`);
            }
        }
    }
    console.log(
        "check-dist: the manifests of dist removed, the bundles' imports checked",
    );
}

if (import.meta.main) {
    main();
}
