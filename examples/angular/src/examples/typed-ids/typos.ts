// What the registry catches. Each call below has a typo in an id, and each is a compile error:
// the `@ts-expect-error` above it is the proof, because TypeScript rejects that comment on a
// line that compiles. Without the registry the same calls compile, and the typo is found only
// when the model answers: that answer is what the example shows next to each one.
import type { ChartModel, CommandResult } from "@fragiola/charts-angular";
import type { Types } from "./chart";

export interface Typo {
    /** the line as it would be written */
    readonly code: string;
    /** what the model answers at run time, when nothing stopped the typo earlier */
    readonly answer: string;
}

const told = (result: CommandResult): string =>
    result.ok ? "applied" : `${result.error.code}: ${result.error.message}`;

export function typos(model: ChartModel<Types>): readonly Typo[] {
    return [
        {
            code: 'model.run("series.hide", { seriesId: "revenu" })',
            // @ts-expect-error "revenu" is not a series of the registry
            answer: told(model.run("series.hide", { seriesId: "revenu" })),
        },
        {
            code: 'model.run("viewport.zoom", { axisId: "mnth", domain: [0, 1] })',
            answer: told(
                // @ts-expect-error "mnth" is not an axis of the registry
                model.run("viewport.zoom", { axisId: "mnth", domain: [0, 1] }),
            ),
        },
        {
            code: 'model.get("series-by", { id: "costs" })',
            answer:
                // @ts-expect-error "costs" is not a series of the registry
                model.get("series-by", { id: "costs" }) === undefined
                    ? "undefined: no such series"
                    : "found",
        },
    ];
}
