import { parseCanvasColor } from "../../src/canvas/raster-points.ts";
import type { WebglCanvas, WebglHost } from "../../src/webgl/webgl-host.ts";
import { fakeCanvasHost } from "./fake-canvas.ts";

/** One call on the fake WebGL context. */
export interface GlCall {
    readonly name: string;
    readonly args: readonly unknown[];
}

/** A WebGL2 context stand-in: records every call, compiles and links everything. */
export function fakeGl(
    /** what the driver answers, by method name (default: nothing) */
    driver: Record<string, (...args: unknown[]) => unknown> = {},
) {
    const calls: GlCall[] = [];
    const created = new Map<string, Set<unknown>>();
    const deleted = new Map<string, Set<unknown>>();
    const track = (
        into: Map<string, Set<unknown>>,
        kind: string,
        object: unknown,
    ) => {
        const known = into.get(kind) ?? new Set();
        known.add(object);
        into.set(kind, known);
    };
    let ids = 0;
    const constants: Record<string, number> = {};
    const answers: Record<string, (...args: unknown[]) => unknown> = {
        createShader: () => ({ shader: ++ids }),
        createProgram: () => ({ program: ++ids }),
        createBuffer: () => ({ buffer: ++ids }),
        createVertexArray: () => ({ vao: ++ids }),
        getShaderParameter: () => true,
        getProgramParameter: () => true,
        getUniformLocation: (_program, name) => ({ uniform: name }),
        getAttribLocation: (_program, name) => String(name).length,
        ...driver,
    };
    const gl = new Proxy(
        {},
        {
            get(_target, key: string) {
                if (/^[A-Z_0-9]+$/.test(key)) {
                    constants[key] ??= Object.keys(constants).length + 1;
                    return constants[key];
                }
                return (...args: unknown[]) => {
                    calls.push({ name: key, args });
                    const answer = answers[key]?.(...args);
                    const made =
                        /^create(Buffer|VertexArray|Program|Shader)$/.exec(key);
                    if (made && answer)
                        track(created, made[1] as string, answer);
                    const freed =
                        /^delete(Buffer|VertexArray|Program|Shader)$/.exec(key);
                    // (deleting what was never made, or twice, is counted once)
                    if (
                        freed &&
                        created.get(freed[1] as string)?.has(args[0] as object)
                    ) {
                        track(deleted, freed[1] as string, args[0] as object);
                    }
                    return answer;
                };
            },
        },
    ) as unknown as WebGL2RenderingContext;
    return {
        gl,
        calls,
        named: (name: string) => calls.filter((call) => call.name === name),
        /** the last value set for a uniform, by its name */
        uniform: (name: string) =>
            calls
                .filter(
                    (call) =>
                        call.name.startsWith("uniform") &&
                        (call.args[0] as { uniform?: string } | null)
                            ?.uniform === name,
                )
                .at(-1)
                ?.args.slice(1),
        clear: () => {
            calls.length = 0;
        },
        /**
         * The objects the context holds now, by kind: every one created and not deleted since
         * the test began (`clear` does not forget them); a lost context takes them all
         * (`forget`).
         */
        live: () => {
            const held = { buffers: 0, arrays: 0, programs: 0, shaders: 0 };
            const kinds = {
                Buffer: "buffers",
                VertexArray: "arrays",
                Program: "programs",
                Shader: "shaders",
            } as const;
            for (const [kind, key] of Object.entries(kinds)) {
                held[key] =
                    (created.get(kind)?.size ?? 0) -
                    (deleted.get(kind)?.size ?? 0);
            }
            return held;
        },
        forget: () => {
            created.clear();
            deleted.clear();
        },
    };
}

/** A canvas stand-in for the WebGL painter. */
export function fakeWebglCanvas(): WebglCanvas {
    return Object.assign(new EventTarget(), {
        width: 300,
        height: 150,
    }) as unknown as WebglCanvas;
}

/** A WebGL host over a fake context (or none), its frames and theme driven by the test. */
export function fakeWebglHost(
    style: Record<string, string>,
    context: WebGL2RenderingContext | null,
) {
    const page = fakeCanvasHost(style);
    let lost: (() => void) | undefined;
    let restored: (() => void) | undefined;
    const host: WebglHost = {
        ...page.host,
        context: () => context,
        observeContext: (_canvas, onLost, onRestored) => {
            lost = onLost;
            restored = onRestored;
            return () => {
                lost = undefined;
                restored = undefined;
            };
        },
        parseColor: (value) =>
            parseCanvasColor(
                { red: "#ff0000", green: "#008000", blue: "#0000ff" }[value] ??
                    value,
            ),
    };
    return {
        ...page,
        host,
        loseContext: () => lost?.(),
        restoreContext: () => restored?.(),
    };
}
