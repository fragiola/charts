// The schemas are the types the code uses: `FromSchema` reads a schema's type, and the typecheck
// (`pnpm typecheck` runs on the tests) fails when the document's schema or a command's payload
// or result schema drifts from its TypeScript type. The table below names every command: a new
// one that is missing from it fails the run-time half of this test.
import { describe, expect, expectTypeOf, it } from "vitest";
import { axisAdd, axisRemove, axisSet } from "../../src/commands/axis.ts";
import { batch } from "../../src/commands/batch.ts";
import { brushClear, brushSet } from "../../src/commands/brush.ts";
import { COMMANDS } from "../../src/commands/catalogue.ts";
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
    selectionSet,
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

describe("the schemas equal their TypeScript types", () => {
    it("the table holds the whole catalogue, each definition under its own name", () => {
        expect(Object.keys(DEFINITIONS).sort()).toEqual(
            [...COMMANDS.keys()].sort(),
        );
        for (const [name, definition] of Object.entries(DEFINITIONS)) {
            expect(definition.name).toBe(name);
            expect(COMMANDS.get(name as CommandName)).toBe(definition);
        }
    });

    it("every command's payload", () => {
        // a batch's schema takes any command as JSON; its type names each one (below)
        expectTypeOf<Omit<SchemaPayloads, "batch">>().toEqualTypeOf<
            Omit<CodePayloads, "batch">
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
    });
});
