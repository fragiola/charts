import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PORTS } from "../scripts/ports.ts";

const root = join(import.meta.dirname, "..");

/**
 * Ports other Fragiola projects serve on (their dev servers, previews and fixtures), and 5201,
 * this library's site dev: an app here on one of them would fail, or answer another project's
 * suite, when both run on the same machine.
 */
const TAKEN = [
    5174, 5180, 5181, 5182, 5183, 5184, 5185, 5190, 5191, 5192, 5197, 5198,
    5199, 5200, 5201, 5320, 5330, 5340,
];

describe("the apps' ports", () => {
    it("are distinct and no other Fragiola project's", () => {
        const ports = Object.values(PORTS);
        expect(new Set(ports).size).toBe(ports.length);
        for (const port of ports) {
            expect(TAKEN).not.toContain(port);
        }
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
});
