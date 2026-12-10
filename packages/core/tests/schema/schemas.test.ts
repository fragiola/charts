// The schemas are the types the code uses: `FromSchema` reads a schema's type, and the typecheck
// (`pnpm typecheck` runs on the tests) fails when the document's schema or a command's payload
// or result schema drifts from its TypeScript type. The table below names every command: a new
// one that is missing from it fails the run-time half of this test.
import { describe, expect, expectTypeOf, it } from "vitest";
import {
    annotationAdd,
    annotationRemove,
    annotationSet,
} from "../../src/commands/annotation.ts";
import { axisAdd, axisRemove, axisSet } from "../../src/commands/axis.ts";
import { batch } from "../../src/commands/batch.ts";
import { brushClear, brushSet } from "../../src/commands/brush.ts";
import { COMMAND_DEFINITIONS } from "../../src/commands/catalogue.ts";
import { chartSet } from "../../src/commands/chart.ts";
import type {
    CommandEnvelope,
    CommandName,
    PayloadOf,
    ResultOf,
} from "../../src/commands/command-types.ts";
import {
    focusAcross,
    focusFirst,
    focusIn,
    focusLast,
    focusNext,
    focusOut,
    focusPage,
    focusPrevious,
} from "../../src/commands/focus.ts";
import { pointBlur, pointFocus } from "../../src/commands/point.ts";
import { pointsShift } from "../../src/commands/points.ts";
import {
    selectionAdd,
    selectionClear,
    selectionRemove,
    selectionSet,
    selectionToggle,
} from "../../src/commands/selection.ts";
import {
    seriesAdd,
    seriesFocus,
    seriesHide,
    seriesMove,
    seriesRemove,
    seriesSet,
    seriesShow,
    seriesToggle,
} from "../../src/commands/series.ts";
import {
    viewportFit,
    viewportFollow,
    viewportPan,
    viewportReset,
    viewportZoom,
} from "../../src/commands/viewport.ts";
import type {
    Annotation,
    AxisDescriptor,
    AxisJson,
    AxisRange,
    Brush,
    ChartDocument,
    ChartFocus,
    FocusReturn,
    PointRef,
    SeriesDescriptor,
    SeriesJson,
    Viewport,
} from "../../src/model/chart-types.ts";
import type {
    annotationSchema,
    axisDescriptorSchema,
    axisRangeSchema,
    axisSchema,
    brushSchema,
    chartFocusSchema,
    chartSchema,
    focusReturnSchema,
    pointRefSchema,
    seriesDescriptorSchema,
    seriesSchema,
    viewportSchema,
} from "../../src/schema/chart-schema.ts";
import type { FromSchema } from "../../src/schema/from-schema.ts";

/** Every command's definition, by name: the keys must be the whole catalogue. */
const DEFINITIONS = {
    "chart.set": chartSet,
    "axis.add": axisAdd,
    "axis.set": axisSet,
    "axis.remove": axisRemove,
    "series.add": seriesAdd,
    "series.set": seriesSet,
    "series.move": seriesMove,
    "series.remove": seriesRemove,
    "series.hide": seriesHide,
    "series.show": seriesShow,
    "series.toggle": seriesToggle,
    "viewport.zoom": viewportZoom,
    "viewport.pan": viewportPan,
    "viewport.fit": viewportFit,
    "viewport.reset": viewportReset,
    "viewport.follow": viewportFollow,
    "brush.set": brushSet,
    "brush.clear": brushClear,
    "selection.set": selectionSet,
    "selection.add": selectionAdd,
    "selection.remove": selectionRemove,
    "selection.toggle": selectionToggle,
    "selection.clear": selectionClear,
    "series.focus": seriesFocus,
    "point.focus": pointFocus,
    "point.blur": pointBlur,
    "focus.next": focusNext,
    "focus.previous": focusPrevious,
    "focus.first": focusFirst,
    "focus.last": focusLast,
    "focus.page": focusPage,
    "focus.across": focusAcross,
    "focus.in": focusIn,
    "focus.out": focusOut,
    "annotation.add": annotationAdd,
    "annotation.set": annotationSet,
    "annotation.remove": annotationRemove,
    "points.shift": pointsShift,
    batch,
} satisfies { readonly [C in CommandName]: { readonly name: C } };

type Definitions = typeof DEFINITIONS;

/** A type with its intersections merged, all the way down (tuples and arrays kept). */
type Flat<T> = T extends readonly unknown[]
    ? { readonly [K in keyof T]: Flat<T[K]> }
    : T extends object
      ? { [K in keyof T]: Flat<T[K]> }
      : T;

/** The payload types the schemas describe, and the ones the code uses. */
type SchemaPayloads = {
    [C in CommandName]: Flat<FromSchema<Definitions[C]["payloadSchema"]>>;
};
type CodePayloads = { [C in CommandName]: Flat<PayloadOf<C>> };
type SchemaResults = {
    [C in CommandName]: Flat<FromSchema<Definitions[C]["resultSchema"]>>;
};
type CodeResults = { [C in CommandName]: Flat<ResultOf<C>> };

/** The commands whose type is narrower than their schema (each tested on its own below). */
type Looser = "batch" | "viewport.zoom" | "viewport.fit";

describe("every schema of the catalogue is a tool definition's", () => {
    const TOP = [
        "object",
        "array",
        "string",
        "number",
        "integer",
        "boolean",
        "null",
    ];

    it("a payload schema is one object at the top, with no combinator", () => {
        for (const [name, definition] of COMMAND_DEFINITIONS) {
            const schema = definition.payloadSchema;
            expect(schema.type, name).toBe("object");
            expect(schema.oneOf ?? schema.anyOf, name).toBeUndefined();
            expect(schema.additionalProperties, name).toBe(false);
        }
    });

    it("a result schema has a type at the top", () => {
        for (const [name, definition] of COMMAND_DEFINITIONS) {
            expect(TOP, name).toContain(definition.resultSchema.type);
        }
    });

    it("the two forms of a zoom and of a fit are told apart before the command runs", () => {
        const zoom = COMMAND_DEFINITIONS.get("viewport.zoom");
        const fit = COMMAND_DEFINITIONS.get("viewport.fit");
        const paths = (
            definition: typeof zoom,
            payload: Record<string, unknown>,
        ) =>
            (definition?.payloadIssues?.(payload) ?? []).map(
                (issue) => issue.path,
            );
        expect(paths(zoom, { axisId: "x", domain: [0, 1] })).toEqual([]);
        expect(paths(zoom, { axisId: "x", factor: 2, around: 1 })).toEqual([]);
        expect(paths(zoom, { axisId: "x" })).toEqual(["/domain"]);
        expect(paths(zoom, { axisId: "x", factor: 2 })).toEqual(["/around"]);
        expect(paths(zoom, { axisId: "x", around: 2 })).toEqual(["/factor"]);
        expect(
            paths(zoom, { axisId: "x", domain: [0, 1], factor: 2, around: 1 }),
        ).toEqual(["/factor", "/around"]);
        expect(paths(fit, { to: "brush" })).toEqual([]);
        expect(paths(fit, { ranges: [] })).toEqual([]);
        expect(paths(fit, {})).toEqual(["/ranges"]);
        expect(paths(fit, { to: "brush", ranges: [] })).toEqual(["/to"]);
    });
});

describe("the schemas equal their TypeScript types", () => {
    it("the table holds the whole catalogue, each definition under its own name", () => {
        expect(Object.keys(DEFINITIONS).sort()).toEqual(
            [...COMMAND_DEFINITIONS.keys()].sort(),
        );
        for (const [name, definition] of Object.entries(DEFINITIONS)) {
            expect(definition.name).toBe(name);
            expect(COMMAND_DEFINITIONS.get(name as CommandName)).toBe(
                definition,
            );
        }
    });

    it("every command's payload", () => {
        // a batch's schema takes any command as JSON; its type names each one (below)
        expectTypeOf<Omit<SchemaPayloads, Looser>>().toEqualTypeOf<
            Omit<CodePayloads, Looser>
        >();
        // one object at the top, for an API that takes a tool's input schema: the schema lists
        // the fields of both forms, the type is the forms, and the command checks which one
        expectTypeOf<SchemaPayloads["viewport.zoom"]>().toEqualTypeOf<{
            readonly axisId: string;
            readonly domain?: readonly [number, number];
            readonly factor?: number;
            readonly around?: number;
        }>();
        expectTypeOf<PayloadOf<"viewport.zoom">>().toExtend<
            SchemaPayloads["viewport.zoom"]
        >();
        expectTypeOf<SchemaPayloads["viewport.fit"]>().toEqualTypeOf<{
            readonly ranges?: readonly Flat<AxisRange>[];
            readonly to?: "brush";
        }>();
        expectTypeOf<PayloadOf<"viewport.fit">>().toExtend<
            SchemaPayloads["viewport.fit"]
        >();
        expectTypeOf<SchemaPayloads["batch"]>().toEqualTypeOf<{
            readonly commands: readonly Flat<CommandEnvelope>[];
        }>();
        expectTypeOf<PayloadOf<"batch">>().toExtend<{
            readonly commands: readonly CommandEnvelope[];
        }>();
    });

    it("every command's result", () => {
        expectTypeOf<SchemaResults>().toEqualTypeOf<CodeResults>();
    });

    it("the document and its pieces", () => {
        expectTypeOf<Flat<FromSchema<typeof chartSchema>>>().toEqualTypeOf<
            Flat<ChartDocument>
        >();
        expectTypeOf<Flat<FromSchema<typeof axisSchema>>>().toEqualTypeOf<
            Flat<AxisJson>
        >();
        expectTypeOf<Flat<FromSchema<typeof seriesSchema>>>().toEqualTypeOf<
            Flat<SeriesJson>
        >();
        expectTypeOf<
            Flat<FromSchema<typeof axisDescriptorSchema>>
        >().toEqualTypeOf<Flat<AxisDescriptor>>();
        expectTypeOf<
            Flat<FromSchema<typeof seriesDescriptorSchema>>
        >().toEqualTypeOf<Flat<SeriesDescriptor>>();
        expectTypeOf<
            FromSchema<typeof pointRefSchema>
        >().toEqualTypeOf<PointRef>();
        expectTypeOf<
            FromSchema<typeof chartFocusSchema>
        >().toEqualTypeOf<ChartFocus>();
        expectTypeOf<
            Flat<FromSchema<typeof focusReturnSchema>>
        >().toEqualTypeOf<Flat<FocusReturn>>();
        expectTypeOf<
            FromSchema<typeof axisRangeSchema>
        >().toEqualTypeOf<AxisRange>();
        expectTypeOf<Flat<FromSchema<typeof brushSchema>>>().toEqualTypeOf<
            Flat<Brush>
        >();
        expectTypeOf<
            FromSchema<typeof viewportSchema>
        >().toEqualTypeOf<Viewport>();
        expectTypeOf<Flat<FromSchema<typeof annotationSchema>>>().toEqualTypeOf<
            Flat<Annotation>
        >();
    });
});
