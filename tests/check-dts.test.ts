// scripts/check-dts.ts: the built declarations use no `any`, and declare no type that no entry
// exports (a type a public signature names is one an app can name).
import { describe, expect, it } from "vitest";
import {
    anyUses,
    declarationFileOf,
    declaredNames,
    exportedTypes,
    publicNames,
    unexportedNames,
    unexportedReached,
} from "../scripts/check-dts.ts";

const CHUNK = `
/** a comment naming interface Ghost { } changes nothing */
interface Options { readonly size: Size; }
interface Size { readonly width: number; }
type Helper$1 = string;
declare function create(options: Options): Helper$1;
export { create as a, Options as b };
`;

const ENTRY = `
import { a as create, b as Options } from "./chunk-abc.js";
interface Local { readonly value: number; }
export declare function read(local: Local): number;
declare function ChartArea(): null;
declare namespace parts_d_exports {
  export { ChartArea as Area };
}
export { type Options, create, parts_d_exports as Chart };
`;

describe("check-dts", () => {
    it("finds `any` in code, not in comments or strings", () => {
        expect(anyUses('/** any */ const a: "any";\nlet b: any;')).toEqual([
            "let b: any;",
        ]);
    });

    it("reads what an entry makes public: declarations, lists and a namespace's members", () => {
        expect(publicNames(ENTRY).sort()).toEqual(
            ["Chart", "ChartArea", "Options", "create", "read"].sort(),
        );
    });

    it("counts a declaration exported under another name as public", () => {
        expect(
            publicNames(
                "declare function bind(): void;\nexport { bind as ɵbind };\n",
            ).sort(),
        ).toEqual(["bind", "ɵbind"]);
    });

    it("reads every declaration of a file, a bundler's suffix dropped", () => {
        expect(declaredNames(CHUNK)).toEqual([
            "Options",
            "Size",
            "Helper",
            "create",
        ]);
    });

    it("lists the declarations no entry exports, in the entries and in the chunks", () => {
        const files = new Map([
            ["chunk-abc.d.ts", CHUNK],
            ["index.d.ts", ENTRY],
        ]);
        expect(unexportedNames(files)).toEqual([
            "chunk-abc.d.ts: Size",
            "chunk-abc.d.ts: Helper",
            "index.d.ts: Local",
        ]);
        // a package that re-exports another whole inherits its names
        expect(unexportedNames(files, ["Size", "Helper", "Local"])).toEqual([]);
    });

    it("lets a part's own props and the type-level helpers stay local", () => {
        const files = new Map([
            [
                "index.d.ts",
                "interface ChartRootOwnProps { }\ntype Simplify<T> = T;\nexport type ChartRootProps = Simplify<ChartRootOwnProps>;",
            ],
        ]);
        expect(unexportedNames(files)).toEqual([]);
    });

    it("takes a package's entries from the types of its exports: ng-packagr's one file", () => {
        expect(
            exportedTypes({
                exports: {
                    ".": {
                        "@fragiola/source": "./src/index.ts",
                        types: "./dist/types/fragiola-charts-angular.d.ts",
                        import: "./dist/fesm2022/fragiola-charts-angular.mjs",
                    },
                    "./package.json": "./package.json",
                },
            }),
        ).toEqual(["types/fragiola-charts-angular.d.ts"]);
        const files = new Map([["types/fragiola-charts-angular.d.ts", ENTRY]]);
        expect(unexportedNames(files)).toContain(
            "types/fragiola-charts-angular.d.ts: read",
        );
        expect(
            unexportedNames(files, [], ["types/fragiola-charts-angular.d.ts"]),
        ).toEqual(["types/fragiola-charts-angular.d.ts: Local"]);
    });

    it("ignores the `bind:` member svelte2tsx writes in a component's declarations", () => {
        expect(
            anyUses(
                "interface $$IsomorphicComponent {\n    z_$$bindings?: ReturnType<__sveltets_Render<any>['bindings']>;\n    other?: any;\n}",
            ),
        ).toEqual(["other?: any;"]);
    });

    it("resolves an unbundled package's imports to their declaration files", () => {
        const files = new Set([
            "index.d.ts",
            "components/chart-area.svelte.d.ts",
            "utils/render.d.ts",
        ]);
        expect(
            declarationFileOf(
                "index.d.ts",
                "./components/chart-area.svelte",
                files,
            ),
        ).toBe("components/chart-area.svelte.d.ts");
        expect(
            declarationFileOf(
                "components/chart-area.svelte.d.ts",
                "../utils/render.js",
                files,
            ),
        ).toBe("utils/render.d.ts");
        expect(
            declarationFileOf("index.d.ts", "svelte", files),
        ).toBeUndefined();
    });

    it("lists, in an unbundled package, the declarations a public one reaches that no entry exports", () => {
        const files = new Map([
            [
                "index.d.ts",
                [
                    'export * from "@fragiola/charts";',
                    'export type { ChartAreaProps } from "./components/chart-area.svelte";',
                    'export * as Chart from "./parts.js";',
                    'export { useArea } from "./runes/use-area.svelte.js";',
                ].join("\n"),
            ],
            [
                "parts.d.ts",
                'export { default as Area } from "./components/chart-area.svelte";\n',
            ],
            [
                "components/chart-area.svelte.d.ts",
                [
                    'import type { PartProps } from "../utils/render.js";',
                    "export type ChartAreaProps = PartProps & { d?: string };",
                    "declare function $$render(): { props: ChartAreaProps };",
                    "interface $$IsomorphicComponent {",
                    "    (internal: unknown, props: ReturnType<typeof $$render>['props']): {};",
                    "}",
                    "declare const ChartArea: $$IsomorphicComponent;",
                    "export default ChartArea;",
                ].join("\n"),
            ],
            [
                "runes/use-area.svelte.d.ts",
                [
                    'import { type Hidden } from "../utils/render.js";',
                    "export declare function useArea(): Hidden;",
                ].join("\n"),
            ],
            [
                "utils/render.d.ts",
                [
                    "export interface PartProps { readonly class?: string }",
                    "export interface Hidden { readonly value: number }",
                    "/** a helper of the module's own, which no public declaration names */",
                    "export declare function attachProps(): void;",
                ].join("\n"),
            ],
        ]);
        // `PartProps` is not exported: the props of `Chart.Area` name it; `Hidden` neither, a rune
        // returns it; `attachProps` is reached by nothing
        expect(unexportedReached(files, ["index.d.ts"])).toEqual([
            "utils/render.d.ts: PartProps",
            "utils/render.d.ts: Hidden",
        ]);
        const fixed = new Map(files);
        fixed.set(
            "index.d.ts",
            `${files.get("index.d.ts")}\nexport type { Hidden, PartProps } from "./utils/render.js";`,
        );
        expect(unexportedReached(fixed, ["index.d.ts"])).toEqual([]);
    });
});
