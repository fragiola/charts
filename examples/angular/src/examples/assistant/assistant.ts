// The scripted assistant, and the app's side of a tool-calling loop. Swap `REQUESTS` for a call
// to the API you use: hand it `model.get("commands")` as tool definitions, and run what it
// answers through `runToolCall`. Nothing below knows a provider.
import {
    type ChartData,
    type ChartModel,
    type CommandResult,
    type Middleware,
    veto,
} from "@fragiola/charts-angular";

/** The commits an assistant causes: tagged, so an undo stack or a log can tell them apart. */
const ASSISTANT_META = { source: "assistant" } as const;

/**
 * The permission boundary: never leave the chart with nothing drawn. A middleware sees every
 * command before it runs, whoever sent it, so the rule holds for the assistant, the legend and
 * the keyboard alike. Filtering the tools an assistant is offered is a convenience; this is the
 * safeguard.
 */
export const keepOneVisible: Middleware = (context, next) => {
    const hides =
        context.command === "series.hide" ||
        (context.command === "series.toggle" &&
            !context.get("series-by", { id: context.payload.seriesId })
                ?.hidden);
    if (!hides) return next();
    const visible = context.get("visible-series");
    return visible.length === 1 && visible[0]?.id === context.payload.seriesId
        ? veto("The last visible series cannot be hidden")
        : next();
};

/** One tool call and what came back: both are plain data, shown as they are. */
export interface Step {
    /** the call as the assistant wrote it: JSON text, not yet trusted */
    readonly call: string;
    readonly result:
        | CommandResult
        | { ok: false; error: { code: "invalid_json"; message: string } };
}

export interface Exchange {
    readonly id: number;
    readonly prompt: string;
    readonly steps: readonly Step[];
    /** what the assistant says at the end, from its last result */
    readonly reply: string;
}

/** Runs one tool call: parse, then `dispatch`. A parse error is the app's; the rest, the model's. */
function runToolCall(model: ChartModel, call: string): Step["result"] {
    let envelope: unknown;
    try {
        envelope = JSON.parse(call);
    } catch {
        return {
            ok: false,
            error: { code: "invalid_json", message: "The call is not JSON" },
        };
    }
    // validated against the command's schema, then the middleware, then run: never a throw
    return model.dispatch(envelope, { meta: ASSISTANT_META });
}

interface Request {
    readonly prompt: string;
    /**
     * the calls the assistant writes, in order: it stops at the first that is applied, and each
     * one after a refusal is its correction
     */
    readonly calls: (data: ChartData) => readonly string[];
    readonly done: string;
    readonly gaveUp: string;
}

/** The index of a series' largest value: what an assistant asks the app before "the warmest". */
function warmestDay(data: ChartData, seriesId: string): number {
    const stored = data.get(seriesId);
    let best = 0;
    if (!stored) return best;
    for (let index = 1; index < stored.length; index++) {
        if ((stored.y[index] as number) > (stored.y[best] as number)) {
            best = index;
        }
    }
    return best;
}

const JUNE = Date.UTC(2025, 5, 1);
const SEPTEMBER = Date.UTC(2025, 8, 1);

export const REQUESTS: readonly Request[] = [
    {
        prompt: "Zoom to the summer",
        // the first try names the season; the error's path points at the field, and the
        // second try is the domain in the axis' units
        calls: () => [
            JSON.stringify({
                command: "viewport.zoom",
                payload: { axisId: "day", domain: "summer" },
            }),
            JSON.stringify({
                command: "viewport.zoom",
                payload: { axisId: "day", domain: [JUNE, SEPTEMBER] },
            }),
        ],
        done: "Showing June to August.",
        gaveUp: "I could not zoom the chart.",
    },
    {
        prompt: "Mark the warmest day in Lisbon",
        // two commands as one step: a batch applies all of it or nothing
        calls: (data) => [
            JSON.stringify({
                command: "batch",
                payload: {
                    commands: [
                        {
                            command: "series.show",
                            payload: { seriesId: "lisbon" },
                        },
                        {
                            command: "selection.set",
                            payload: {
                                points: [
                                    {
                                        seriesId: "lisbon",
                                        index: warmestDay(data, "lisbon"),
                                    },
                                ],
                            },
                        },
                    ],
                },
            }),
        ],
        done: "The warmest day in Lisbon is selected.",
        gaveUp: "I could not select it.",
    },
    {
        prompt: "Hide Porto",
        calls: () => [
            JSON.stringify({
                command: "series.hide",
                payload: { seriesId: "porto" },
            }),
        ],
        done: "Porto is hidden.",
        gaveUp: "Porto is the only city shown, so it stays.",
    },
    {
        prompt: "Hide Lisbon",
        calls: () => [
            JSON.stringify({
                command: "series.hide",
                payload: { seriesId: "lisbon" },
            }),
        ],
        done: "Lisbon is hidden.",
        gaveUp: "Lisbon is the only city shown, so it stays.",
    },
    {
        prompt: "Delete the chart",
        // a command that does not exist: the assistant made it up
        calls: () => [JSON.stringify({ command: "chart.delete", payload: {} })],
        done: "Done.",
        gaveUp: "There is no tool for that.",
    },
    {
        prompt: "Start over",
        calls: () => [
            JSON.stringify({
                command: "batch",
                payload: {
                    commands: [
                        { command: "viewport.reset" },
                        { command: "selection.clear" },
                        {
                            command: "series.show",
                            payload: { seriesId: "lisbon" },
                        },
                        {
                            command: "series.show",
                            payload: { seriesId: "porto" },
                        },
                    ],
                },
            }),
        ],
        done: "Everything is shown again.",
        gaveUp: "I could not reset the chart.",
    },
];

/** Plays one request: each call is dispatched, and a refusal is followed by the next call. */
export function answer(
    model: ChartModel,
    data: ChartData,
    request: Request,
): Omit<Exchange, "id"> {
    const steps: Step[] = [];
    for (const call of request.calls(data)) {
        const result = runToolCall(model, call);
        steps.push({ call, result });
        if (result.ok) break;
    }
    const applied = steps.at(-1)?.result.ok ?? false;
    return {
        prompt: request.prompt,
        steps,
        reply: applied ? request.done : request.gaveUp,
    };
}
