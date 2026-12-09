import type { ChartData } from "../data/create-chart-data.ts";
import type { ChartState } from "../model/chart-types.ts";
import { chartIssues } from "../model/validate-chart.ts";
import type { NavigationOptions } from "../navigation/navigate.ts";
import type { Range } from "../scale/range.ts";
import type { JsonSchema, ValidationIssue } from "../schema/json-schema.ts";
import type {
    CommandError,
    CommandErrorCode,
    CommandName,
    PayloadOf,
    ResultOf,
} from "./command-types.ts";

/** Why a reducer did not apply. */
export type Failure = { readonly ok: false; readonly error: CommandError };

/** A reducer's success: its result and the next state. */
export interface Applied<R> {
    readonly ok: true;
    readonly value: R;
    readonly state: ChartState;
}

/** What a reducer can use besides the state. */
export interface ReduceContext {
    /** an axis' full domain: its `extent`, else the data's (the model's `extentOf` option) */
    extentOf(axisId: string, state: ChartState): Range | undefined;
    /** the chart's data store, when the model was given one: what the `focus.*` commands walk */
    readonly data: ChartData | undefined;
    /** how the model navigates (`ChartModelOptions.navigation`) */
    readonly navigation: NavigationOptions;
    /** an id no axis or series of `state` has; `undefined` when the app's `createId` gives none */
    createId(kind: "axis" | "series", state: ChartState): string | undefined;
    /**
     * runs the command at `index` of a batch on the working state, through validation and the
     * middleware chain; a failure's path is from the batch's payload (`/commands/<index>/...`)
     */
    runInBatch(
        command: string,
        payload: unknown,
        index: number,
        state: ChartState,
    ): Applied<unknown> | Failure;
}

/** A command: its description (written for an assistant choosing a tool), schemas and reducer. */
export interface CommandDefinition<C extends CommandName = CommandName> {
    readonly name: C;
    readonly description: string;
    readonly payloadSchema: JsonSchema;
    readonly resultSchema: JsonSchema;
    /**
     * What the schema cannot say with one object at its top (a payload that is one of two
     * forms): the issues of a payload that matches the schema. They are `invalid_payload`,
     * answered with the schema's, before any middleware
     */
    payloadIssues?(
        payload: Readonly<Record<string, unknown>>,
    ): readonly ValidationIssue[];
    // a method, so the definition of one command is a `CommandDefinition` of any
    reduce(
        state: ChartState,
        payload: PayloadOf<C>,
        context: ReduceContext,
    ): Applied<ResultOf<C>> | Failure;
}

export function applied<R>(value: R, state: ChartState): Applied<R> {
    return { ok: true, value, state };
}

export function fail(
    code: CommandErrorCode,
    message: string,
    path?: string,
    issues?: readonly ValidationIssue[],
): Failure {
    return {
        ok: false,
        error: {
            code,
            message,
            ...(path !== undefined ? { path } : {}),
            ...(issues !== undefined ? { issues } : {}),
        },
    };
}

/** A new frozen state from the old one and the changed fields. */
export function nextState(
    state: ChartState,
    changes: Partial<ChartState>,
): ChartState {
    return Object.freeze({ ...state, ...changes });
}

/** Declares a command, keeping its schemas' literal types (the type tests read them). */
export function defineCommand<
    C extends CommandName,
    const P extends JsonSchema,
    const R extends JsonSchema,
>(
    definition: CommandDefinition<C> & {
        readonly payloadSchema: P;
        readonly resultSchema: R;
    },
): CommandDefinition<C> & {
    readonly payloadSchema: P;
    readonly resultSchema: R;
} {
    return definition;
}

/**
 * A descriptor edit's outcome: applied when the document it leaves is still valid, else refused
 * with the document's issues. An issue under `prefix` (the edited entry's path in the document)
 * names the payload field at fault.
 */
export function appliedIfValid<R>(
    value: R,
    state: ChartState,
    prefix: string,
): Applied<R> | Failure {
    const issues = chartIssues(state);
    const [first] = issues;
    if (!first) return applied(value, state);
    const field = first.path.startsWith(`${prefix}/`)
        ? first.path.slice(prefix.length)
        : undefined;
    return fail("refused", `${first.path} ${first.message}`, field, issues);
}
