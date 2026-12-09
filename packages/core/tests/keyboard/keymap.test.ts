import { describe, expect, it } from "vitest";
import { COMMAND_DEFINITIONS } from "../../src/commands/catalogue.ts";
import type { CommandName } from "../../src/commands/command-types.ts";
import {
    followedKeymap,
    type KeyAction,
    keyBinding,
    keymapFor,
    keymapOf,
} from "../../src/keyboard/keymap.ts";
import { validateSchema } from "../../src/schema/validate-schema.ts";

const ACTIONS: readonly KeyAction[] = [
    "next",
    "previous",
    "across-next",
    "across-previous",
    "first",
    "last",
    "start",
    "end",
    "page-forward",
    "page-back",
    "select",
    "add-to-selection",
    "out",
    "zoom-in",
    "zoom-out",
    "pan-forward",
    "pan-back",
    "help",
];

describe("the keymap", () => {
    it("is data: every entry a key, its modifiers, an action and, for a move, its command", () => {
        const keymap = keymapFor("ltr");
        expect(Object.isFrozen(keymap)).toBe(true);
        expect(
            [...new Set(keymap.map((entry) => entry.action))].sort(),
        ).toEqual([...ACTIONS].sort());
        // JSON all the way: what the app's help is written from
        expect(JSON.parse(JSON.stringify(keymap))).toEqual(keymap);
        for (const entry of keymap) {
            expect(Object.isFrozen(entry)).toBe(true);
            if (!entry.command) continue;
            // a command of the catalogue, with a payload its schema takes
            const definition = COMMAND_DEFINITIONS.get(
                entry.command.command as CommandName,
            );
            expect(definition, entry.key).toBeDefined();
            expect(
                validateSchema(
                    definition?.payloadSchema ?? {},
                    entry.command.payload ?? {},
                ),
            ).toEqual([]);
        }
        // every move of the focus is one command; what depends on the screen or the level is not
        expect(
            keymap
                .filter((entry) => entry.command)
                .map((entry) => entry.action)
                .sort(),
        ).toEqual(
            [
                "next",
                "previous",
                "across-next",
                "across-previous",
                "first",
                "last",
                "start",
                "end",
                "page-forward",
                "page-back",
            ].sort(),
        );
    });

    it("maps key presses to entries: Shift and Ctrl included", () => {
        const keymap = keymapFor("ltr");
        const action = (key: string, shift = false, ctrl = false) =>
            keyBinding(keymap, { key, shift, ctrl })?.action;
        expect(action("ArrowRight")).toBe("next");
        expect(action("ArrowRight", true)).toBe("pan-forward");
        expect(action("ArrowDown", true)).toBe("across-next");
        expect(action("ArrowUp")).toBe("across-previous");
        expect(action("Home")).toBe("first");
        expect(action("Home", false, true)).toBe("start");
        expect(action("End", false, true)).toBe("end");
        expect(action("PageDown")).toBe("page-forward");
        expect(action("+", true)).toBe("zoom-in");
        expect(action("=")).toBe("zoom-in");
        expect(action("Enter")).toBe("select");
        expect(action(" ")).toBe("add-to-selection");
        expect(action("Escape")).toBe("out");
        expect(action("?", true)).toBe("help");
        expect(action("a")).toBeUndefined();
        // Ctrl is part of the key: Ctrl and an arrow is not the chart's
        expect(action("ArrowRight", false, true)).toBeUndefined();
        expect(keyBinding(keymap, { key: "Home" })?.command).toEqual({
            command: "focus.first",
        });
        expect(keyBinding(keymap, { key: "End", ctrl: true })?.command).toEqual(
            { command: "focus.last", payload: { scope: "all" } },
        );
    });

    it("mirrors left and right in a right-to-left page", () => {
        const rtl = keymapFor("rtl");
        const action = (key: string, shift = false) =>
            keyBinding(rtl, { key, shift })?.action;
        expect(action("ArrowLeft")).toBe("next");
        expect(action("ArrowRight")).toBe("previous");
        expect(action("ArrowLeft", true)).toBe("pan-forward");
        // the other keys do not change
        expect(action("Home")).toBe("first");
        expect(action("ArrowDown")).toBe("across-next");
    });

    it("binds no modifier with Tab, Enter, Space or Escape, no Tab at all, and no screen reader key", () => {
        for (const direction of ["ltr", "rtl"] as const) {
            const keymap = keymapFor(direction);
            for (const entry of keymap) {
                expect(entry.key).not.toBe("Tab");
                // a screen reader's own: its modifiers, and the single letters of its browse mode
                expect(["Insert", "CapsLock", "Alt"]).not.toContain(entry.key);
                expect(entry.key).not.toMatch(/^[a-z0-9]$/i);
                if (["Enter", " ", "Escape"].includes(entry.key)) {
                    expect(entry.shift, entry.key).toBe(false);
                    expect(entry.ctrl ?? false, entry.key).toBe(false);
                }
            }
            for (const key of ["Enter", " ", "Escape", "Tab"]) {
                expect(
                    keyBinding(keymap, { key, shift: true }),
                ).toBeUndefined();
                expect(keyBinding(keymap, { key, ctrl: true })).toBeUndefined();
            }
            expect(keyBinding(keymap, { key: "Tab" })).toBeUndefined();
        }
        // not even a remapped keymap follows Tab
        expect(
            keyBinding([{ key: "Tab", action: "next" }], { key: "Tab" }),
        ).toBeUndefined();
    });

    it("a family's keymap puts its own entries first and drops actions", () => {
        const keymap = keymapOf(
            "ltr",
            [{ key: "Home", ctrl: true, action: "out" }],
            ["help"],
        );
        expect(keyBinding(keymap, { key: "Home", ctrl: true })?.action).toBe(
            "out",
        );
        // the plain Home is another key
        expect(keyBinding(keymap, { key: "Home" })?.action).toBe("first");
        expect(keyBinding(keymap, { key: "?" })).toBeUndefined();
    });

    it("walks down or up the screen for horizontal bars: the inline arrows go across", () => {
        for (const direction of ["ltr", "rtl"] as const) {
            const forward = direction === "ltr" ? "ArrowRight" : "ArrowLeft";
            const back = direction === "ltr" ? "ArrowLeft" : "ArrowRight";
            const down = keymapFor(direction, "down");
            const action = (key: string, shift = false) =>
                keyBinding(down, { key, shift })?.action;
            expect(action("ArrowDown")).toBe("next");
            expect(action("ArrowUp")).toBe("previous");
            expect(action(forward)).toBe("across-next");
            expect(action(back)).toBe("across-previous");
            // Shift and an inline arrow still pans the zoom axis
            expect(action(forward, true)).toBe("pan-forward");
            expect(action(back, true)).toBe("pan-back");
            expect(action("Home")).toBe("first");
            const up = keymapFor(direction, "up");
            expect(keyBinding(up, { key: "ArrowUp" })?.action).toBe("next");
            expect(keyBinding(up, { key: "ArrowDown" })?.action).toBe(
                "previous",
            );
            // the same actions, each once a key
            expect(down.map((entry) => entry.action).sort()).toEqual(
                keymapFor(direction)
                    .map((entry) => entry.action)
                    .sort(),
            );
            expect(keymapFor(direction, "down")).toBe(down);
            expect(Object.isFrozen(down)).toBe(true);
        }
    });

    it("refuses Enter, Space and Escape with a modifier whatever the keymap says", () => {
        const keymap = [
            { key: "Enter", ctrl: true, action: "select" },
            { key: " ", action: "add-to-selection" },
        ] as const;
        expect(
            keyBinding(keymap, { key: "Enter", ctrl: true }),
        ).toBeUndefined();
        expect(keyBinding(keymap, { key: " ", shift: true })).toBeUndefined();
        expect(keyBinding(keymap, { key: " " })?.action).toBe(
            "add-to-selection",
        );
    });

    it("lists only the entries a key can run from a remap", () => {
        const defaults = keymapFor("ltr");
        expect(followedKeymap(undefined, defaults)).toBe(defaults);
        const followed = followedKeymap(
            [
                null,
                { action: "next" },
                { key: "Tab", action: "next" },
                { key: "Enter", ctrl: true, action: "select" },
                { key: "Escape", shift: true, action: "out" },
                { key: " ", action: "add-to-selection" },
                { key: "Enter", shift: false, action: "select" },
                { key: "j", action: "next" },
            ],
            defaults,
        );
        expect(followed).toEqual([
            { key: " ", shift: false, action: "add-to-selection" },
            { key: "Enter", shift: false, action: "select" },
            { key: "j", action: "next" },
        ]);
        expect(Object.isFrozen(followed)).toBe(true);
    });
});
