// The chart's keymap as data (`engine.get("keymap")`): an app documents it from the same entries
// the engine follows, with its own text, and remaps it (`createChartEngine({ keymap })`). The
// keys follow the APG conventions for a composite with one tab stop: the arrows move among
// siblings, Home and End go to the ends (with Ctrl: of everything), PageUp and PageDown jump,
// Enter and Space act on the focused entity, Escape goes up a level.
//
// Keys are logical: in a right-to-left page the x axis is mirrored, so ArrowLeft moves to the
// next point (towards larger x) and ArrowRight to the previous one. No entry binds Tab (the
// page's own) or a modifier with Enter, Space or Escape, and none uses Alt, Insert or CapsLock,
// the screen readers' modifiers.
import type { BatchEntry } from "../commands/command-types.ts";
import type { Direction } from "../geometry/inline-range.ts";
import type { ChartTypes } from "../model/chart-types.ts";

/**
 * What a key does. The focus moves at whatever level it is on (the chart, a series, a point):
 *
 * - `next`, `previous`, `first`, `last`: a sibling; `start`, `end`: the first and last of the
 *   whole series, outside a zoomed view too; `page-forward`, `page-back`: a jump;
 * - `across-next`, `across-previous`: the other series, at the same x;
 * - `select`, `add-to-selection`: on a point, select it (alone, or with the others); above the
 *   points, drill in;
 * - `out`: clear the brush when there is one, else drill out one level;
 * - `zoom-in`, `zoom-out`, `pan-forward`, `pan-back`: the viewport;
 * - `help`: announce the keymap itself (a record of kind `"keymap"`: the app says or shows it);
 * - `command`: a key the app bound to a command of its own.
 */
export type KeyAction =
    | "next"
    | "previous"
    | "across-next"
    | "across-previous"
    | "first"
    | "last"
    | "start"
    | "end"
    | "page-forward"
    | "page-back"
    | "select"
    | "add-to-selection"
    | "out"
    | "zoom-in"
    | "zoom-out"
    | "pan-forward"
    | "pan-back"
    | "help"
    | "command";

/** One key of the keymap. */
export interface KeymapEntry<T extends ChartTypes = ChartTypes> {
    /** `KeyboardEvent.key` */
    readonly key: string;
    /** with Shift (true), without (false), or either (absent) */
    readonly shift?: boolean;
    /** with Ctrl, or Command on a Mac (true); absent: without */
    readonly ctrl?: boolean;
    readonly action: KeyAction;
    /**
     * the model command the key runs, as `dispatch` takes it, when the key is one command (the
     * moves of the focus). Absent for an action the engine works out on screen (a zoom around
     * the focused point) or that depends on where the focus is (`select`, `out`)
     */
    readonly command?: BatchEntry<T>;
}

/** A key press, as the keymap reads it. */
export interface KeyPress {
    readonly key: string;
    readonly shift?: boolean;
    readonly ctrl?: boolean;
}

function entries(forward: string, back: string): readonly KeymapEntry[] {
    const all: KeymapEntry[] = [
        {
            key: forward,
            shift: false,
            action: "next",
            command: { command: "focus.next" },
        },
        {
            key: back,
            shift: false,
            action: "previous",
            command: { command: "focus.previous" },
        },
        { key: forward, shift: true, action: "pan-forward" },
        { key: back, shift: true, action: "pan-back" },
        {
            key: "ArrowDown",
            action: "across-next",
            command: { command: "focus.across", payload: { to: "next" } },
        },
        {
            key: "ArrowUp",
            action: "across-previous",
            command: { command: "focus.across", payload: { to: "previous" } },
        },
        { key: "Home", action: "first", command: { command: "focus.first" } },
        { key: "End", action: "last", command: { command: "focus.last" } },
        {
            key: "Home",
            ctrl: true,
            action: "start",
            command: { command: "focus.first", payload: { scope: "all" } },
        },
        {
            key: "End",
            ctrl: true,
            action: "end",
            command: { command: "focus.last", payload: { scope: "all" } },
        },
        {
            key: "PageDown",
            action: "page-forward",
            command: { command: "focus.page", payload: { to: "next" } },
        },
        {
            key: "PageUp",
            action: "page-back",
            command: { command: "focus.page", payload: { to: "previous" } },
        },
        { key: "Enter", shift: false, action: "select" },
        { key: " ", shift: false, action: "add-to-selection" },
        { key: "Escape", shift: false, action: "out" },
        { key: "+", action: "zoom-in" },
        { key: "=", action: "zoom-in" },
        { key: "-", action: "zoom-out" },
        { key: "_", action: "zoom-out" },
        { key: "?", action: "help" },
    ];
    return Object.freeze(
        all.map((entry) =>
            Object.freeze({
                ...entry,
                ...(entry.command
                    ? {
                          command: Object.freeze({
                              ...entry.command,
                              ...(entry.command.payload
                                  ? {
                                        payload: Object.freeze(
                                            entry.command.payload,
                                        ),
                                    }
                                  : {}),
                          }),
                      }
                    : {}),
            } as KeymapEntry),
        ),
    );
}

const LTR = entries("ArrowRight", "ArrowLeft");
const RTL = entries("ArrowLeft", "ArrowRight");

/** The keymap of a page direction. */
export function keymapFor(direction: Direction): readonly KeymapEntry[] {
    return direction === "rtl" ? RTL : LTR;
}

const matches = (entry: KeymapEntry, press: KeyPress) =>
    entry.key === press.key &&
    (entry.shift === undefined || entry.shift === (press.shift ?? false)) &&
    (entry.ctrl ?? false) === (press.ctrl ?? false);

/**
 * The entry a key press runs in a keymap (the first that matches), or undefined. Tab is never
 * one: it is how the keyboard leaves the chart.
 */
export function keyBinding<T extends ChartTypes = ChartTypes>(
    keymap: readonly KeymapEntry<T>[],
    press: KeyPress,
): KeymapEntry<T> | undefined {
    if (press.key === "Tab") return undefined;
    return keymap.find((entry) => matches(entry as KeymapEntry, press));
}

/**
 * A family's keymap: the cartesian one for a direction without the `drop`ped actions, with
 * `extra` entries first (an extra entry wins over a base entry for the same key).
 */
export function keymapOf(
    direction: Direction,
    extra: readonly KeymapEntry[] = [],
    drop: readonly KeyAction[] = [],
): readonly KeymapEntry[] {
    return Object.freeze([
        ...extra.map((entry) => Object.freeze({ ...entry })),
        ...keymapFor(direction).filter(
            (entry) =>
                !drop.includes(entry.action) &&
                !extra.some(
                    (own) =>
                        own.key === entry.key &&
                        (own.ctrl ?? false) === (entry.ctrl ?? false) &&
                        (own.shift === undefined ||
                            entry.shift === undefined ||
                            own.shift === entry.shift),
                ),
        ),
    ]);
}
