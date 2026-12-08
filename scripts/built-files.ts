// From Query Builder (fragiola/query-builder, scripts/built-files.ts), itself from Calendar
// (fragiola/calendar), itself from Data Grid (fragiola/data-grid, scripts/built-files.ts), same
// author and licence. A package's built files and the chunks each imports: what the size report
// lists and the features' bundle guard walks (scripts/size-report.ts, scripts/check-bundle.ts).
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** The chunks a built file imports (`./name.js`, `./name.mjs`), by file name. */
export function chunksOf(source: string): string[] {
    return [
        ...source.matchAll(
            /(?:from|import)\s*\(?\s*["']\.\/([^"']+\.m?js)["']/g,
        ),
    ].map(([, name]) => name ?? "");
}

/**
 * The sibling entries an ng-packagr bundle imports by the package's own name
 * (`@fragiola/pivot-table-angular/internal` is `fragiola-pivot-table-angular-internal.mjs`
 * beside it): an Angular package's entry shares code with another entry only through its public
 * API, so what it pays includes that entry. A name with no such file (the core's) is not one.
 */
export function siblingEntriesOf(source: string): string[] {
    return [
        ...source.matchAll(
            /(?:from|import)\s*\(?\s*["']@fragiola\/([^"']+)["']/g,
        ),
    ].map(([, name]) => `fragiola-${(name ?? "").replaceAll("/", "-")}.mjs`);
}

/** A package's built files, relative to its `dist`: tsdown's `*.js`, ng-packagr's `fesm2022/*.mjs`. */
export function builtFiles(dist: string): string[] {
    const fesm = join(dist, "fesm2022");
    return [
        ...readdirSync(dist).filter((file) => file.endsWith(".js")),
        ...(existsSync(fesm)
            ? readdirSync(fesm)
                  .filter((file) => file.endsWith(".mjs"))
                  .map((file) => `fesm2022/${file}`)
            : []),
    ].sort();
}
