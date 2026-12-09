import { readFileSync } from "node:fs";
import { join } from "node:path";
import { READY, RESIZE, THEME } from "examples-shared/embed/messages";
import { THEMES } from "examples-shared/themes";
import { describe, expect, it, vi } from "vitest";
import { PORTS, SITE_DEV_PORT } from "../../../scripts/ports.ts";
import { prePaintTheme } from "../vite.shared.ts";

// The embed app's side of the site export contract (fragiola/www CONTRACT.md §5): its page is no
// page for search engines, it has the stage the specs and the site look for, the theme is set by
// an inline script before the first paint from the shared theme list, the messages carry the
// contract's names, and the app serves on this repository's own ports. What it renders is checked
// in a browser (examples/shared/e2e/iframe.spec.ts).

// messages.ts reads `window` when it loads (is it in a frame?): give it one outside a browser
vi.hoisted(() => {
    Object.assign(globalThis, { window: globalThis, parent: globalThis });
});

const APP = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(APP, path), "utf-8");

describe("the embed page", () => {
    const html = read("index.html");

    it("is not indexed (§5.1)", () => {
        expect(html).toContain('<meta name="robots" content="noindex" />');
    });

    it("has the stage, on the surface palette, and loads the embed", () => {
        expect(html).toMatch(/<div\s+id="root"\s+data-testid="stage"/);
        expect(html).toContain("palette-surface");
        expect(html).toContain('src="/src/embed/main.tsx"');
    });
});

describe("the pre-paint theme script", () => {
    const plugin = prePaintTheme();
    const [tag] = (
        plugin.transformIndexHtml as () => {
            tag: string;
            children: string;
            injectTo: string;
        }[]
    )();

    it("runs at the top of <body>, before the app's module", () => {
        expect(tag?.tag).toBe("script");
        expect(tag?.injectTo).toBe("body-prepend");
    });

    it("knows every theme's scheme, and falls back to light", () => {
        for (const theme of THEMES) {
            expect(tag?.children).toContain(
                `"${theme.name}":"${theme.scheme}"`,
            );
        }
        expect(tag?.children).toContain('asked : "light"');
    });

    it("sets the scheme on <html> and the theme on <body>, never from storage", () => {
        expect(tag?.children).toContain("html.dataset.theme");
        expect(tag?.children).toContain("html.style.colorScheme");
        expect(tag?.children).toContain("document.body.dataset.exampleTheme");
        expect(tag?.children).not.toMatch(/localStorage|sessionStorage/);
    });
});

describe("the embed's messages", () => {
    it("carry the contract's names (§5.2)", () => {
        expect(READY).toBe("fragiola:example:ready");
        expect(RESIZE).toBe("fragiola:example:resize");
        expect(THEME).toBe("fragiola:example:theme");
    });

    it("are sent by the embed host: ready once, a flow example's height", () => {
        const main = read("src/embed/main.tsx");
        expect(main).toContain("postReady(id)");
        expect(main).toContain("reportHeight(id, content.current)");
        expect(main).toContain("followTheme()");
    });
});

describe("the embed app's ports", () => {
    it("come from scripts/ports.ts, and are not the site dev server's", () => {
        expect(read("vite.config.ts")).toContain("PORTS.examplesDev");
        expect(read("vite.config.ts")).not.toMatch(/\?\? \d{4}/);
        expect(PORTS.examplesDev).not.toBe(SITE_DEV_PORT);
        expect(PORTS.examples).not.toBe(SITE_DEV_PORT);
    });
});
