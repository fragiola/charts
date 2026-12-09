import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PORTS, reuseServer, SITE_DEV_PORT } from "../scripts/ports.ts";
import { DEV_PORT } from "../site/dev-proxy.ts";

const root = join(import.meta.dirname, "..");

/**
 * Ports other Fragiola projects serve on (their dev servers, previews and fixtures): an app here
 * on one of them would fail, or answer another project's suite, when both run on the same machine.
 */
const TAKEN = [
    5174, 5180, 5181, 5182, 5183, 5184, 5185, 5190, 5191, 5192, 5197, 5198,
    5199, 5200, 5320, 5330, 5340,
];

describe("the apps' ports", () => {
    it("are distinct and no other Fragiola project's", () => {
        const ports = Object.values(PORTS);
        expect(new Set(ports).size).toBe(ports.length);
        for (const port of ports) {
            expect(TAKEN).not.toContain(port);
            expect(port).not.toBe(SITE_DEV_PORT);
        }
    });

    it("keep 5201 for the site dev server, the one fragiola.com proxies", () => {
        expect(SITE_DEV_PORT).toBe(5201);
        expect(DEV_PORT).toBe(SITE_DEV_PORT);
        expect(TAKEN).not.toContain(SITE_DEV_PORT);
    });

    it("come from scripts/ports.ts only: no app script or config names one", () => {
        for (const app of readdirSync(join(root, "apps"))) {
            const manifest = readFileSync(
                join(root, "apps", app, "package.json"),
                "utf8",
            );
            expect(manifest, app).not.toMatch(/--port|localhost:\d/);
            const config = readFileSync(
                join(root, "apps", app, "vite.config.ts"),
                "utf8",
            );
            expect(config, app).toContain("scripts/ports.ts");
            expect(config, app).not.toMatch(/port:\s*\d/);
        }
    });

    it("are reused by Playwright only when asked: another worktree serves on the same port", () => {
        expect(reuseServer({})).toBe(false);
        expect(reuseServer({ CI: "1" })).toBe(false);
        expect(reuseServer({ E2E_REUSE_SERVER: "1" })).toBe(true);
        for (const config of [
            "apps/playground/e2e/playwright.config.ts",
            "apps/perf/harness/playwright.config.ts",
            "examples/shared/e2e/config.ts",
        ]) {
            const source = readFileSync(join(root, config), "utf8");
            const reuses = [
                ...source.matchAll(/reuseExistingServer: (.+),/g),
            ].map(([, value]) => value);
            expect(reuses.length, config).toBeGreaterThan(0);
            for (const value of reuses) {
                expect(value, config).toBe("reuseServer()");
            }
        }
    });
});
