import {
    annotationAdd,
    annotationRemove,
    annotationSet,
} from "./annotation.ts";
import { axisAdd, axisRemove, axisSet } from "./axis.ts";
import { batch } from "./batch.ts";
import { brushClear, brushSet } from "./brush.ts";
import { chartSet } from "./chart.ts";
import type { CommandName } from "./command-types.ts";
import type { CommandDefinition } from "./define-command.ts";
import {
    focusAcross,
    focusFirst,
    focusIn,
    focusLast,
    focusNext,
    focusOut,
    focusPage,
    focusPrevious,
} from "./focus.ts";
import { pointBlur, pointFocus } from "./point.ts";
import { pointsShift } from "./points.ts";
import {
    selectionAdd,
    selectionClear,
    selectionRemove,
    selectionSet,
    selectionToggle,
} from "./selection.ts";
import {
    seriesAdd,
    seriesFocus,
    seriesHide,
    seriesMove,
    seriesRemove,
    seriesSet,
    seriesShow,
    seriesToggle,
} from "./series.ts";
import {
    viewportFit,
    viewportFollow,
    viewportPan,
    viewportReset,
    viewportZoom,
} from "./viewport.ts";

/** Every command as the bus holds it, by name, in the order `get("commands")` lists them. */
export const COMMAND_DEFINITIONS: ReadonlyMap<CommandName, CommandDefinition> =
    new Map(
        (
            [
                chartSet,
                axisAdd,
                axisSet,
                axisRemove,
                seriesAdd,
                seriesSet,
                seriesMove,
                seriesRemove,
                seriesHide,
                seriesShow,
                seriesToggle,
                viewportZoom,
                viewportPan,
                viewportFit,
                viewportReset,
                viewportFollow,
                brushSet,
                brushClear,
                selectionSet,
                selectionAdd,
                selectionRemove,
                selectionToggle,
                selectionClear,
                seriesFocus,
                pointFocus,
                pointBlur,
                focusNext,
                focusPrevious,
                focusFirst,
                focusLast,
                focusPage,
                focusAcross,
                focusIn,
                focusOut,
                annotationAdd,
                annotationSet,
                annotationRemove,
                pointsShift,
                batch,
            ] as unknown as CommandDefinition[]
        ).map((definition) => [definition.name, definition]),
    );
