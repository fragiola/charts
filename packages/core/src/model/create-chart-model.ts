// The chart model: the Fragiola model API (guidelines, architecture/model-api.md) over the
// chart's interaction state. Written fresh, after Dockable's shape (fragiola/dockable,
// packages/core/src/commands/ and state/queries.ts): one immutable state, every change a command
// through a bus with middleware and events, every read a key on `get` / `is`. Series values are
// not here: they live in the data store (AGENTS.md rule 5).
import { COMMAND_DEFINITIONS } from "../commands/catalogue.ts";
import type {
    CommandEnvelope,
    CommandName,
    CommandResult,
    PayloadOf,
    ResultOf,
} from "../commands/command-types.ts";
import { COMMANDS } from "../commands/commands.ts";
import {
    type Applied,
    type CommandDefinition,
    type Failure,
    fail,
    type ReduceContext,
} from "../commands/define-command.ts";
import type { ChartData } from "../data/create-chart-data.ts";
import { dataExtentOf } from "../data/data-extent-of.ts";
import { focusOf } from "../navigation/chart-focus.ts";
import type { NavigationOptions } from "../navigation/navigate.ts";
import type { Range } from "../scale/range.ts";
import { validateSchema } from "../schema/validate-schema.ts";
import {
    LOCAL_TIME_ZONE,
    resolveTimeZone,
} from "../time-zone/resolve-time-zone.ts";
import type {
    ChartGetKey,
    ChartGetMap,
    ChartIsKey,
    ChartIsMap,
    CommandInfo,
} from "./chart-queries.ts";
import type {
    Annotation,
    ChartDocument,
    ChartFocus,
    ChartState,
    ChartTypes,
    SeriesDescriptor,
} from "./chart-types.ts";
import { freeId } from "./free-id.ts";
import { loadDocument } from "./load-document.ts";

export interface RunOptions {
    /** a step of a continuous gesture (a wheel zoom, a drag): listeners may skip it */
    readonly transient?: boolean;
    /** free-form data for middleware and listeners */
    readonly meta?: Readonly<Record<string, unknown>>;
}

/** What a middleware sees of every command. */
export interface CommandContextBase<T extends ChartTypes = ChartTypes> {
    /** the state the command applies to (inside a batch: the batch's working state) */
    readonly state: ChartState<T>;
    readonly get: ChartModel<T>["get"];
    readonly meta: Readonly<Record<string, unknown>>;
    readonly transient: boolean;
    /** `can` / `check`: no side effects */
    readonly dryRun: boolean;
}

/**
 * What a middleware sees, and may change (`payload`, replaced or changed in place: validated
 * again after the chain). Checking
 * `command` narrows `payload`.
 */
export type CommandContext<T extends ChartTypes = ChartTypes> = {
    [C in CommandName]: CommandContextBase<T> & {
        readonly command: C;
        payload: PayloadOf<C, T>;
    };
}[CommandName];

export type Middleware<T extends ChartTypes = ChartTypes> = (
    context: CommandContext<T>,
    next: () => CommandResult,
) => CommandResult;

/** One command of a batch, as its event reports it. */
export interface BatchStep {
    readonly command: string;
    /** the payload the command ran with: a middleware's replacement, if one gave it */
    readonly payload: unknown;
    readonly result: unknown;
}

/** What listeners get of every commit. */
export interface CommandEventBase<T extends ChartTypes = ChartTypes> {
    readonly before: ChartState<T>;
    readonly after: ChartState<T>;
    readonly transient: boolean;
    readonly meta: Readonly<Record<string, unknown>>;
    /** a batch's commands, in order */
    readonly commands?: readonly BatchStep[];
}

/**
 * One commit, as listeners get it. Checking `command` narrows `payload` and `result`. `payload`
 * is the one the command ran with: a middleware's replacement, if one gave it.
 */
export type CommandEvent<T extends ChartTypes = ChartTypes> = {
    [C in CommandName]: CommandEventBase<T> & {
        readonly command: C;
        readonly payload: PayloadOf<C, T>;
        readonly result: CommandResult<ResultOf<C, T>>;
    };
}[CommandName];

export interface ChartModelOptions {
    /**
     * ids for the axes and series a document or a command (`axis.add`, `series.add`) leaves
     * without one; default: the first free `axis-<n>` / `series-<n>`. An id already taken is
     * asked for again. Never called by `can` and `check` (no side effects): their answer
     * carries the default id
     */
    readonly createId?: (kind: "axis" | "series") => string;
    /**
     * The chart's data store. The model keeps no values (they are not model state): it reads
     * the store when a navigation command (`focus.next`, `focus.in`, ...) walks a series'
     * points, and for the axes' extents unless `extentOf` says otherwise. Without it the
     * `focus.*` commands are refused.
     */
    readonly data?: ChartData;
    /** how the `focus.*` commands move: whether they wrap, whether `focus.in` remembers */
    readonly navigation?: NavigationOptions;
    /**
     * An axis' full domain when its descriptor has no `extent`; default: the data's extent
     * (`dataExtentOf(data)`) when the model has `data`. Without either, such an axis has no
     * bounds.
     */
    readonly extentOf?: (
        axisId: string,
        state: ChartState,
    ) => Range | undefined;
}

/**
 * The chart's model: the five verbs (`run`, `can`, `check`, `get`, `is`) plus `dispatch`, `use`
 * and `subscribe`, all bound (`const { run } = model` works). `T` types its series and axis ids.
 */
export interface ChartModel<T extends ChartTypes = ChartTypes> {
    /** runs a command: the only way the state changes. Never throws on bad input */
    run<C extends CommandName>(
        command: C,
        payload: PayloadOf<C, T>,
        options?: RunOptions,
    ): CommandResult<ResultOf<C, T>>;
    /** whether `run` would apply (the same rules and middleware, nothing changed) */
    can<C extends CommandName>(
        command: C,
        payload: PayloadOf<C, T>,
        options?: RunOptions,
    ): boolean;
    /** what `run` would return, with the reason when it would not apply: a dry run */
    check<C extends CommandName>(
        command: C,
        payload: PayloadOf<C, T>,
        options?: RunOptions,
    ): CommandResult<ResultOf<C, T>>;
    get<K extends ChartGetKey>(
        ...args: ChartGetMap<T>[K]["payload"] extends undefined
            ? [key: K, payload?: undefined]
            : [key: K, payload: ChartGetMap<T>[K]["payload"]]
    ): ChartGetMap<T>[K]["value"];
    is<K extends ChartIsKey>(
        ...args: undefined extends ChartIsMap<T>[K]
            ? [key: K, payload?: ChartIsMap<T>[K]]
            : [key: K, payload: ChartIsMap<T>[K]]
    ): boolean;
    /**
     * runs untrusted JSON (`{ command, payload }`): the envelope and the payload are validated.
     * Its errors point into the envelope (`/command`, `/payload/seriesId`)
     */
    dispatch(envelope: unknown, options?: RunOptions): CommandResult;
    use(middleware: Middleware<T>): () => void;
    subscribe(listener: (event: CommandEvent<T>) => void): () => void;
}

/** What `dispatch` takes: a command's name, its payload, and whether it is a gesture's step. */
const envelopeSchema = {
    type: "object",
    properties: {
        command: { type: "string", minLength: 1 },
        payload: {},
        transient: { type: "boolean" },
    },
    required: ["command"],
    additionalProperties: false,
} as const;

const EMPTY_IDS: readonly string[] = Object.freeze([]);
const NO_ANNOTATIONS: readonly Annotation[] = Object.freeze([]);

/**
 * Where the caller's input holds a command, as JSON Pointers: an error's `path` points into what
 * the caller gave. `run`, `can` and `check` are given a payload; `dispatch` an envelope.
 */
interface ErrorPaths {
    /** the command's name; nowhere in a `run` (it is an argument) */
    readonly command?: string;
    /** the payload: its fields' paths start here */
    readonly payload: string;
    /** a batch's step: where a middleware's error inside it points */
    readonly step?: string;
}
const IN_RUN: ErrorPaths = { payload: "" };
/** A command that applied, with the payload it ran with (a middleware may have replaced it). */
type Ran = Applied<unknown> & { readonly payload: unknown };
const IN_ENVELOPE: ErrorPaths = { command: "/command", payload: "/payload" };

/** A reducer's failure, its payload-relative paths moved under `prefix`. */
function under(prefix: string, failure: Failure): Failure {
    const { error } = failure;
    if (prefix === "" || error.path === undefined) return failure;
    const path = `${prefix}${error.path}`;
    // a failed batch step's schema issues point into the payload too, and its message starts
    // with the first one's path; a refused descriptor edit's issues are the document's
    if (error.issues && error.code === "invalid_payload") {
        const issues = error.issues.map((issue) => ({
            ...issue,
            path: `${prefix}${issue.path}`,
        }));
        const message = error.message.startsWith(`${error.path} `)
            ? `${prefix}${error.message}`
            : error.message;
        return { ok: false, error: { ...error, message, path, issues } };
    }
    return { ok: false, error: { ...error, path } };
}

/** The state as a document: a copy, without the empty axis ids of a layout's series. */
function documentOf(state: ChartState): ChartDocument {
    const copy = structuredClone(state) as unknown as {
        series: Record<string, unknown>[];
    };
    for (const entry of copy.series) {
        if (entry.xAxisId === "") delete entry.xAxisId;
        if (entry.yAxisId === "") delete entry.yAxisId;
    }
    return copy as unknown as ChartDocument;
}

/**
 * Creates a chart model from a document (`version: 1`); throws `ChartValidationError` if it is
 * not valid (`validateChart` returns the issues instead). `T` types the series and axis ids.
 */
export function createChartModel<T extends ChartTypes = ChartTypes>(
    json: unknown,
    options: ChartModelOptions = {},
): ChartModel<T> {
    let state = loadDocument(json, options.createId);
    const commands: ReadonlyMap<string, CommandDefinition> =
        COMMAND_DEFINITIONS;
    const middlewares: Middleware[] = [];
    const listeners = new Set<(event: CommandEvent) => void>();
    const data = options.data as ChartData | undefined;
    const dataExtent =
        options.extentOf ?? (data ? dataExtentOf(data) : undefined);
    const extentOf = (axisId: string, current: ChartState): Range | undefined =>
        current.axes.find((axis) => axis.id === axisId)?.extent ??
        dataExtent?.(axisId, current);
    const navigation: NavigationOptions = Object.freeze({
        ...options.navigation,
    });
    const focusCache = new WeakMap<ChartState, ChartFocus>();

    let commandList: readonly CommandInfo[] | undefined;
    const visibleCache = new WeakMap<
        readonly SeriesDescriptor[],
        readonly SeriesDescriptor[]
    >();

    function read(current: ChartState, key: string, payload: unknown): unknown {
        const input = (payload ?? {}) as Record<string, unknown>;
        switch (key) {
            case "chart-json":
                return documentOf(current);
            case "chart-state":
                return current;
            case "commands":
                commandList ??= Object.freeze([...COMMANDS.values()]);
                return commandList;
            case "series-by":
                return current.series.find((entry) => entry.id === input.id);
            case "axis-by":
                return current.axes.find((entry) => entry.id === input.id);
            case "axis-extent-by": {
                const axis = current.axes.find(
                    (entry) => entry.id === input.axisId,
                );
                if (!axis) return undefined;
                return axis.scale === "band"
                    ? [0, Math.max(1, axis.categories?.length ?? 0)]
                    : extentOf(axis.id, current);
            }
            case "visible-series": {
                let visible = visibleCache.get(current.series);
                if (!visible) {
                    visible = Object.freeze(
                        current.series.filter((entry) => !entry.hidden),
                    );
                    visibleCache.set(current.series, visible);
                }
                return visible;
            }
            case "time-zone":
                return resolveTimeZone(current.timeZone ?? LOCAL_TIME_ZONE);
            case "viewport":
                return current.viewport;
            case "follow":
                return current.follow ?? EMPTY_IDS;
            case "brush":
                return current.brush;
            case "selection":
                return current.selection;
            case "focused-point":
                return current.focusedPoint;
            case "annotations":
                return current.annotations ?? NO_ANNOTATIONS;
            case "focus": {
                // the same object while the state is the same: a selector can compare it
                let focus = focusCache.get(current);
                if (!focus) {
                    focus = Object.freeze(focusOf(current));
                    focusCache.set(current, focus);
                }
                return focus;
            }
            default:
                return undefined;
        }
    }

    function ask(current: ChartState, key: string, payload: unknown): boolean {
        const input = (payload ?? {}) as Record<string, unknown>;
        switch (key) {
            case "series-hidden":
                return current.series.some(
                    (entry) => entry.id === input.seriesId && entry.hidden,
                );
            case "point-selected":
                return current.selection.some(
                    (point) =>
                        point.seriesId === input.seriesId &&
                        point.index === input.index,
                );
            case "point-focused":
                return (
                    current.focusedPoint?.seriesId === input.seriesId &&
                    current.focusedPoint?.index === input.index
                );
            case "series-focused":
                return (
                    current.focusedSeriesId !== undefined &&
                    current.focusedSeriesId === input.seriesId
                );
            case "viewport-zoomed":
                return Object.keys(current.viewport).length > 0;
            case "axis-zoomed":
                return Object.hasOwn(current.viewport, input.axisId as string);
            case "axis-following":
                return (
                    !Object.hasOwn(current.viewport, input.axisId as string) ||
                    (current.follow ?? EMPTY_IDS).includes(
                        input.axisId as string,
                    )
                );
            default:
                return false;
        }
    }

    const getOn = (current: ChartState) =>
        ((key: string, payload?: unknown) =>
            read(current, key, payload)) as ChartModel["get"];

    /** The payload's schema issues as a failure, or nothing when it is valid. */
    function invalid(
        definition: CommandDefinition,
        payload: unknown,
        at: string,
    ): Failure | undefined {
        let issues = validateSchema(definition.payloadSchema, payload, at);
        if (issues.length === 0 && definition.payloadIssues) {
            issues = definition
                .payloadIssues(payload as Readonly<Record<string, unknown>>)
                .map((issue) => ({ ...issue, path: `${at}${issue.path}` }));
        }
        const [first] = issues;
        return first
            ? fail(
                  "invalid_payload",
                  `${first.path} ${first.message}`,
                  first.path,
                  issues,
              )
            : undefined;
    }

    /**
     * Runs a command on `base`: the lookup, the payload's schema, the middleware chain, the
     * schema again when a middleware ran (it may have replaced the payload or changed it in
     * place), the reducer. Nothing is committed
     * here. `at` is where the caller's input holds the command: its errors point there.
     */
    function execute(
        command: string,
        payload: unknown,
        base: ChartState,
        runOptions: RunOptions,
        dryRun: boolean,
        batchLog: BatchStep[] | undefined,
        at: ErrorPaths,
    ): Ran | Failure {
        const definition = commands.get(command);
        if (!definition) {
            return fail(
                "unknown_command",
                `No command "${command}"`,
                at.command,
            );
        }
        const malformed = invalid(definition, payload, at.payload);
        if (malformed) return malformed;
        let outcome: Ran | Failure | undefined;
        // the command is known and its payload matches its schema: the union holds
        const context = {
            command,
            payload,
            state: base,
            get: getOn(base),
            meta: runOptions.meta ?? {},
            transient: runOptions.transient ?? false,
            dryRun,
        } as CommandContext;
        const reduceContext: ReduceContext = {
            extentOf,
            data,
            navigation,
            // `can` and `check` have no side effects: the app's `createId` is not asked
            createId: (kind, current) =>
                freeId(
                    kind,
                    new Set(
                        (kind === "axis" ? current.axes : current.series).map(
                            (entry) => entry.id,
                        ),
                    ),
                    dryRun ? undefined : options.createId,
                ),
            runInBatch: (inner, innerPayload, index, working) => {
                // from the batch's payload: `under` moves it with the batch's own errors
                const step = `/commands/${index}`;
                const result = execute(
                    inner,
                    innerPayload,
                    working,
                    runOptions,
                    dryRun,
                    undefined,
                    {
                        command: `${step}/command`,
                        payload: `${step}/payload`,
                        step,
                    },
                );
                if (result.ok) {
                    batchLog?.push({
                        command: inner,
                        payload: result.payload,
                        result: result.value,
                    });
                }
                return result;
            },
        };
        // a middleware may have replaced the payload, or changed it in place: validated again
        const throughMiddleware = middlewares.length > 0;
        const core = (): CommandResult => {
            const rewritten = throughMiddleware
                ? invalid(definition, context.payload, at.payload)
                : undefined;
            if (rewritten) {
                outcome = rewritten;
                return outcome;
            }
            const ran = context.payload;
            const reduced = definition.reduce(
                base,
                ran as never,
                reduceContext,
            );
            outcome = reduced.ok
                ? { ...reduced, payload: ran }
                : under(at.payload, reduced);
            return outcome.ok ? { ok: true, value: outcome.value } : outcome;
        };
        const chain = (index: number): CommandResult => {
            const middleware = middlewares[index];
            if (!middleware) {
                return core();
            }
            return middleware(context, () => chain(index + 1));
        };
        let result: CommandResult;
        try {
            result = chain(0);
        } catch (error) {
            return fail(
                "middleware_error",
                error instanceof Error ? error.message : String(error),
                at.step,
            );
        }
        if (!result.ok) {
            return result;
        }
        if (outcome && !outcome.ok) {
            // a middleware answered for a command that failed: the command's own answer
            return outcome;
        }
        if (!outcome) {
            // a middleware answered without calling next
            return fail(
                "middleware_error",
                `A middleware answered "${command}" without running it`,
                at.step,
            );
        }
        return outcome;
    }

    function commit(
        command: string,
        payload: unknown,
        runOptions: RunOptions,
        at: ErrorPaths,
    ): CommandResult {
        const before = state;
        const batchLog: BatchStep[] = [];
        const outcome = execute(
            command,
            payload,
            before,
            runOptions,
            false,
            batchLog,
            at,
        );
        if (!outcome.ok) {
            return outcome;
        }
        const result: CommandResult = { ok: true, value: outcome.value };
        state = outcome.state;
        const event = {
            command,
            // what ran: a middleware's replacement, if one gave it
            payload: outcome.payload,
            result,
            before,
            after: state,
            transient: runOptions.transient ?? false,
            meta: runOptions.meta ?? {},
            ...(command === "batch" ? { commands: batchLog } : {}),
        } as CommandEvent;
        for (const listener of [...listeners]) {
            listener(event);
        }
        return result;
    }

    const dryRun = (
        command: string,
        payload: unknown,
        runOptions: RunOptions = {},
    ) => execute(command, payload, state, runOptions, true, undefined, IN_RUN);

    const model: ChartModel = {
        run: ((
            command: string,
            payload: unknown,
            runOptions: RunOptions = {},
        ) => commit(command, payload, runOptions, IN_RUN)) as ChartModel["run"],
        check: ((
            command: string,
            payload: unknown,
            runOptions?: RunOptions,
        ) => {
            const outcome = dryRun(command, payload, runOptions);
            return outcome.ok ? { ok: true, value: outcome.value } : outcome;
        }) as ChartModel["check"],
        can: ((command: string, payload: unknown, runOptions?: RunOptions) =>
            dryRun(command, payload, runOptions).ok) as ChartModel["can"],
        get: ((key: string, payload?: unknown) =>
            read(state, key, payload)) as ChartModel["get"],
        is: ((key: string, payload?: unknown) =>
            ask(state, key, payload)) as ChartModel["is"],
        dispatch: (envelope, runOptions = {}) => {
            const issues = validateSchema(envelopeSchema, envelope);
            if (issues.length > 0) {
                const [first] = issues;
                return fail(
                    "invalid_payload",
                    `envelope ${first?.path} ${first?.message}`,
                    first?.path,
                    issues,
                );
            }
            const { command, payload, transient } =
                envelope as CommandEnvelope & {
                    transient?: boolean;
                };
            // no payload is an empty one; `null` is not a payload
            return commit(
                command,
                payload === undefined ? {} : payload,
                {
                    ...runOptions,
                    ...(transient !== undefined ? { transient } : {}),
                },
                IN_ENVELOPE,
            );
        },
        use: (middleware) => {
            middlewares.push(middleware);
            return () => {
                const index = middlewares.indexOf(middleware);
                if (index >= 0) middlewares.splice(index, 1);
            };
        },
        subscribe: (listener) => {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
    return Object.freeze(model) as unknown as ChartModel<T>;
}

/** A middleware's refusal: return it instead of calling `next`. */
export function veto(message: string): CommandResult<never> {
    return { ok: false, error: { code: "vetoed", message } };
}
