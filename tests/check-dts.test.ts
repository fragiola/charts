// scripts/check-dts.ts: the built declarations use no `any`, and declare no type that no entry
// exports (a type a public signature names is one an app can name).
import { describe, expect, it } from "vitest";
import {
    anyUses,
    declaredNames,
    exportedTypes,
    publicNames,
    unexportedNames,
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
});
