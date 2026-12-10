// Announcements as data: each move of the focus (onto a series: its summary; onto a point: its
// values and its place; back to the chart), each selection or keyboard viewport change, the
// keymap when it is asked for, and the data a stream appended, becomes a record the app turns
// into a sentence with its own formatter (Intl for numbers and dates). The library writes no
// text (AGENTS.md rule 4).
import type { ChartData } from "../data/create-chart-data.ts";
import { pointFields } from "../data/point-fields.ts";
import type { ChartTypes, FocusLevel, PointRef } from "../model/chart-types.ts";
import type { CommandEvent } from "../model/create-chart-model.ts";
import { focusOf, sameFocus } from "../navigation/chart-focus.ts";
import { navigableSeries, seriesWalk } from "../navigation/navigate.ts";
import { seriesOrder } from "../navigation/series-order.ts";
import type { Range } from "../scale/range.ts";
import type { KeymapEntry } from "./keymap.ts";

/** What changed, for the app to say. */
export type ChartAnnouncement<T extends ChartTypes = ChartTypes> =
    AnnouncedChange<T> & {
        /** the commit's meta: who made the change (`{ source: "keyboard" }`, or the app's own tag) */
        readonly meta: Readonly<Record<string, unknown>>;
    };

/** The change itself, by kind. */
export type AnnouncedChange<T extends ChartTypes = ChartTypes> =
    | {
          /** a series got the keyboard focus: its summary */
          readonly kind: "series";
          readonly seriesId: T["seriesId"];
          /** its place among the series the focus can be on (shown, with data): 1 to `count` */
          readonly position: number;
          readonly count: number;
          /** how many points it has */
          readonly points: number;
          /** the extents of its x and y values, gaps left out; null: it has no value */
          readonly x: Range | null;
          readonly y: Range | null;
          /**
           * the level the focus came from: `"chart"` (the series was entered), `"series"`
           * (from another series) or `"point"` (drilled out of its points)
           */
          readonly from: FocusLevel;
      }
    | {
          /** a point got the keyboard focus */
          readonly kind: "focus";
          readonly seriesId: T["seriesId"];
          readonly index: number;
          /** its values */
          readonly x: number;
          readonly y: number;
          /** its place in the series, in x order: 1 to `count` */
          readonly position: number;
          readonly count: number;
          readonly selected: boolean;
          /**
           * the level the focus came from: `"series"` (drilled into the series), `"point"`
           * (from another point) or `"chart"` (focused directly)
           */
          readonly from: FocusLevel;
          /**
           * its other values: its series' store fields (`{ base }` of a range), or a layout's
           * mark's (`{ share }`, `{ open, high, low, close }`)
           */
          readonly fields?: { readonly [name: string]: number };
      }
    | {
          /** the selection changed */
          readonly kind: "selection";
          /** how many points are selected now */
          readonly size: number;
          /** the point that was added last, with its values, if one was */
          readonly added?: PointRef<T> & {
              readonly x: number;
              readonly y: number;
              readonly fields?: { readonly [name: string]: number };
          };
      }
    | {
          /** the keyboard zoomed or panned an axis */
          readonly kind: "viewport";
          readonly axisId: T["axisId"];
          /** the shown domain; null when the whole extent is shown */
          readonly domain: Range | null;
      }
    | {
          /**
           * a stream changed the data (`data.append`, `data.update`): what happened to each
           * series since the last such announcement. At most one per interval (the engine's
           * `announceData`): the newest replaces the one that waits
           */
          readonly kind: "data";
          readonly series: readonly AnnouncedSeriesData<T>[];
      }
    | {
          /**
           * something was cleared: the brush (by the keyboard), or the focus (it went back to
           * the chart: by the keyboard, or by `focus.out` whoever ran it)
           */
          readonly kind: "clear";
          readonly what: "brush" | "focus";
      }
    | {
          /** the keymap was asked for (the `help` key): the keys, for the app to say or show */
          readonly kind: "keymap";
          readonly keymap: readonly KeymapEntry<T>[];
      };

/** What a stream did to one series since the last data announcement. */
export interface AnnouncedSeriesData<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    /** the points appended */
    readonly appended: number;
    /** the points dropped from the head (the series' `maxLength`) */
    readonly dropped: number;
    /** the series' length now */
    readonly length: number;
    /** its last point's values now (absent when the series is empty) */
    readonly x?: number;
    readonly y?: number;
}

/** Turns an announcement into the app's text (the app's formatter, `Intl` and all). */
export type AnnounceFormatter<T extends ChartTypes = ChartTypes> = (
    announcement: ChartAnnouncement<T>,
) => string;

/** The meta a keyboard command carries, so its commit is announced. */
export const KEYBOARD_META = Object.freeze({ source: "keyboard" });

/**
 * The meta of what the engine does because the data changed: the commands that keep the
 * viewport and the point references right (`viewport.follow`, `points.shift`), and the data
 * announcement. An undo stack or a URL writer skips these commits.
 */
export const DATA_META = Object.freeze({ source: "data" });

const samePoint = (a: PointRef | null, b: PointRef | null) =>
    a === b ||
    (a !== null &&
        b !== null &&
        a.seriesId === b.seriesId &&
        a.index === b.index);

/** The announcement of a commit, or null when it changed nothing to announce. */
export function announcementOf(
    event: CommandEvent,
    data: ChartData,
    /** a layout's values of a point (its mark's `fields`) */
    fieldsOf?: (
        point: PointRef,
    ) => { readonly [name: string]: number } | undefined,
): ChartAnnouncement | null {
    const change = changeOf(event, data, fieldsOf);
    return change && { ...change, meta: event.meta };
}

function changeOf(
    event: CommandEvent,
    data: ChartData,
    fieldsOf:
        | ((point: PointRef) => { readonly [name: string]: number } | undefined)
        | undefined,
): AnnouncedChange | null {
    const { before, after } = event;
    // the references moved with the data: the same points, nothing to say
    if (event.transient || event.command === "points.shift") return null;
    const keyboard = event.meta.source === KEYBOARD_META.source;
    const from = focusOf(before);
    const focus = focusOf(after);
    if (!sameFocus(from, focus)) {
        const stored =
            focus.level === "chart" ? undefined : data.get(focus.seriesId);
        if (focus.level === "point") {
            if (stored && focus.index < stored.length) {
                const fields =
                    fieldsOf?.(focus) ?? pointFields(stored, focus.index);
                const series = after.series.find(
                    (entry) => entry.id === focus.seriesId,
                );
                // its place as the focus walks the series (a bar's: its category's)
                const order = series
                    ? seriesWalk(after, series, stored).order
                    : seriesOrder(stored);
                return {
                    ...(fields ? { fields } : {}),
                    kind: "focus",
                    seriesId: focus.seriesId,
                    index: focus.index,
                    x: stored.x[focus.index] as number,
                    y: stored.y[focus.index] as number,
                    position: order.rankOf(focus.index) + 1,
                    count: stored.length,
                    selected: after.selection.some((entry) =>
                        samePoint(entry, focus),
                    ),
                    from: from.level,
                };
            }
        } else if (focus.level === "series") {
            if (stored) {
                const series = navigableSeries(after, data);
                return {
                    kind: "series",
                    seriesId: focus.seriesId,
                    position:
                        series.findIndex(
                            (entry) => entry.id === focus.seriesId,
                        ) + 1,
                    count: series.length,
                    points: stored.length,
                    x: stored.extent?.x ?? null,
                    y: stored.extent?.y ?? null,
                    from: from.level,
                };
            }
        } else if (keyboard || event.command === "focus.out") {
            return { kind: "clear", what: "focus" };
        }
    }
    if (before.selection !== after.selection) {
        let added: PointRef | undefined;
        for (const point of after.selection) {
            if (!before.selection.some((entry) => samePoint(entry, point))) {
                added = point;
            }
        }
        const stored = added ? data.get(added.seriesId) : undefined;
        const fields = added
            ? (fieldsOf?.(added) ?? pointFields(stored, added.index))
            : undefined;
        return {
            kind: "selection",
            size: after.selection.length,
            ...(added && stored && added.index < stored.length
                ? {
                      added: {
                          seriesId: added.seriesId,
                          index: added.index,
                          x: stored.x[added.index] as number,
                          y: stored.y[added.index] as number,
                          ...(fields ? { fields } : {}),
                      },
                  }
                : {}),
        };
    }
    if (keyboard && before.brush && !after.brush) {
        return { kind: "clear", what: "brush" };
    }
    if (keyboard && before.viewport !== after.viewport) {
        const axisId =
            Object.keys(after.viewport).find(
                (id) => after.viewport[id] !== before.viewport[id],
            ) ??
            Object.keys(before.viewport).find((id) => !(id in after.viewport));
        if (axisId) {
            return {
                kind: "viewport",
                axisId,
                domain: after.viewport[axisId] ?? null,
            };
        }
    }
    return null;
}
