// From Pivot Table (fragiola/pivot-table, examples/shared/tests/manifest.test.ts), same author and licence (itself from
// Query Builder's and Calendar's).
import { afterEach, describe, expect, it } from "vitest";
import { examplesApp } from "../scripts/examples-lib.ts";
import { buildManifest } from "../scripts/manifest.ts";
import { fakeApp } from "./fake-app.ts";

// The manifest builder: the files of each example in its framework's app, and that framework's
// adapter package.

describe("the manifest", () => {
    let remove = () => {};
    afterEach(() => remove());

    it("lists an example's files, entry first, and the packages it installs", async () => {
        const fake = fakeApp("react", {
            "basic-line/index.tsx": [
                'import { Chart } from "@fragiola/charts-react";',
                'import { X } from "lucide-react";',
                'import { styles } from "./styles";',
                'import { demo } from "../_kit/data";',
                "",
            ].join("\n"),
            "basic-line/styles.ts": "export const styles = {};\n",
            "_kit/data.ts": "export const demo = {};\n",
        });
        remove = fake.remove;
        const manifest = await buildManifest(fake.app);
        expect(manifest.examples).toHaveLength(1);
        const [example] = manifest.examples;
        expect(example).toMatchObject({
            id: "basic-line",
            level: "basics",
            layout: "flow",
            files: [
                "basic-line/index.tsx",
                "_kit/data.ts",
                "basic-line/styles.ts",
            ],
            packages: ["@fragiola/charts-react", "lucide-react"],
        });
        expect(manifest.files["basic-line/index.tsx"]?.lang).toBe("tsx");
    });

    it("lists the React package for every React example", async () => {
        const manifest = await buildManifest(examplesApp("react"));
        expect(manifest.examples.length).toBeGreaterThan(0);
        for (const example of manifest.examples) {
            expect(example.packages[0], example.id).toBe(
                "@fragiola/charts-react",
            );
            expect(example.files[0], example.id).toBe(
                `${example.id}/index.tsx`,
            );
        }
    });
});
