// The visual layer in CI's Playwright image, from the host (the examples README, "Golden
// screenshots"): the images are made and compared there only, never by the host's browser.
//
//   node examples/shared/scripts/visual.ts <framework> [playwright args…]
//   pnpm --filter examples-react visual                       compares
//   pnpm --filter examples-react visual --update-snapshots    writes the images
//
// The image has no pnpm: the host builds the packages and the framework's embed, serves it
// (examples/shared/e2e/serve.ts) and the container's Playwright reuses that server
// (`E2E_REUSE_SERVER=1`). The image's tag is the `@playwright/test` the app pins, the one CI's E2E
// jobs run (site/tests/ci-workflow.test.ts). `EXAMPLES_E2E_PORT` moves the server, as in the
// suite's config. The server is this script's child, stopped by its PID when the run ends.
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PORTS } from "../../../scripts/ports.ts";
import { embedBase } from "../e2e/available.ts";
import { FRAMEWORKS, isFramework } from "../src/framework.ts";

const root = join(import.meta.dirname, "../../..");

/** Runs a command on the host, inheriting the terminal; a failure ends the script. */
function run(command: string, args: string[], cwd: string): void {
    const result = spawnSync(command, args, { cwd, stdio: "inherit" });
    if (result.status !== 0) process.exit(result.status ?? 1);
}

/** The Playwright image tag of an app: its pinned `@playwright/test`. */
export function playwrightImage(manifest: string): string {
    const version = (
        JSON.parse(manifest) as { devDependencies?: Record<string, string> }
    ).devDependencies?.["@playwright/test"];
    if (version === undefined) {
        throw new Error("the app does not pin @playwright/test");
    }
    return `mcr.microsoft.com/playwright:v${version}-noble`;
}

/** Waits until the server answers on `url`, or fails after `timeout` ms. */
async function waitFor(url: string, server: ChildProcess, timeout = 60_000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
        if (server.exitCode !== null) {
            throw new Error(`the embed server exited (${server.exitCode})`);
        }
        try {
            if ((await fetch(url)).ok) return;
        } catch {
            // not listening yet
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(`the embed server did not answer on ${url}`);
}

async function main(): Promise<number> {
    const [framework, ...playwrightArgs] = process.argv.slice(2);
    if (!isFramework(framework)) {
        console.error(
            `usage: node examples/shared/scripts/visual.ts <${FRAMEWORKS.join("|")}> [playwright args…]`,
        );
        return 1;
    }
    const app = join(root, "examples", framework);
    const port = Number(
        process.env.EXAMPLES_E2E_PORT ??
            PORTS.examples + FRAMEWORKS.indexOf(framework),
    );
    const base = embedBase(framework);
    const out = `.e2e/dist-${port}`;
    const image = playwrightImage(
        readFileSync(join(app, "package.json"), "utf8"),
    );

    run("pnpm", ["--filter", "./packages/*", "build"], root);
    const build = spawnSync("pnpm", ["run", "build"], {
        cwd: app,
        stdio: "inherit",
        env: { ...process.env, EMBED_BASE: base, EMBED_OUT_DIR: out },
    });
    if (build.status !== 0) return build.status ?? 1;

    const server = spawn(
        process.execPath,
        [join(root, "examples/shared/e2e/serve.ts"), String(port), out, base],
        { cwd: app, stdio: "inherit" },
    );
    try {
        await waitFor(`http://localhost:${port}${base}index.html`, server);
        const uid = process.getuid?.() ?? 1000;
        const gid = process.getgid?.() ?? 1000;
        const docker = spawnSync(
            "docker",
            [
                "run",
                "--rm",
                "--ipc=host",
                "--network",
                "host",
                "--user",
                `${uid}:${gid}`,
                "-e",
                "VISUAL=1",
                "-e",
                "E2E_REUSE_SERVER=1",
                "-e",
                `EXAMPLES_E2E_PORT=${port}`,
                "-e",
                "HOME=/tmp",
                "-v",
                `${root}:/work`,
                "-w",
                `/work/examples/${framework}`,
                image,
                "node_modules/.bin/playwright",
                "test",
                "visual",
                ...playwrightArgs,
            ],
            { stdio: "inherit" },
        );
        return docker.status ?? 1;
    } finally {
        if (server.pid !== undefined && server.exitCode === null) {
            process.kill(server.pid);
        }
    }
}

if (import.meta.main) process.exitCode = await main();
