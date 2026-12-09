// `restoreCommands`: the commands that take a chart back to a saved interaction state, for an
// app's undo stack or URL. The policy (what a step is, where it is kept) stays the app's.
import { describe, expect, it } from "vitest";
import { restoreCommands } from "../../src/commands/restore-commands.ts";
import { createFixture } from "../fixtures/chart.ts";

describe("restoreCommands", () => {
    it("is empty when the chart is already there, and for a target that names nothing", () => {
        const { model } = createFixture();
        const state = model.get("chart-state");
        expect(restoreCommands(state, state)).toEqual([]);
        expect(restoreCommands(state, {})).toEqual([]);
        expect(
            restoreCommands(state, {
                viewport: {},
                brush: null,
                selection: [],
                hidden: [],
            }),
        ).toEqual([]);
    });

    it("takes a changed chart back to an earlier state as one batch", () => {
        const { model } = createFixture();
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 200_000] });
        model.run("selection.set", { points: [{ seriesId: "a", index: 4 }] });
        const saved = model.get("chart-state");
        const hidden = ["b"];

        model.run("viewport.zoom", { axisId: "y", domain: [0, 1] });
        model.run("viewport.reset", { axisId: "x" });
        model.run("brush.set", { ranges: [{ axisId: "x", range: [1, 2] }] });
        model.run("selection.clear", {});
        model.run("series.hide", { seriesId: "a" });

        const commands = restoreCommands(model.get("chart-state"), {
            ...saved,
            hidden,
        });
        expect(commands.map((entry) => entry.command)).toEqual([
            "series.show",
            "viewport.zoom",
            "viewport.reset",
            "brush.clear",
            "selection.set",
            "series.hide",
        ]);
        const events: string[] = [];
        model.subscribe((event) => events.push(event.command));
        expect(model.run("batch", { commands }).ok).toBe(true);
        expect(events).toEqual(["batch"]);
        const after = model.get("chart-state");
        expect(after.viewport).toEqual(saved.viewport);
        expect(after.brush).toBeNull();
        expect(after.selection).toEqual(saved.selection);
        expect(model.is("series-hidden", { seriesId: "a" })).toBe(false);
        expect(model.is("series-hidden", { seriesId: "b" })).toBe(true);
        // and nothing is left to do
        expect(restoreCommands(after, { ...saved, hidden })).toEqual([]);
    });

    it("shows a series before selecting its points, and hides after: the order applies", () => {
        const { model } = createFixture();
        model.run("series.hide", { seriesId: "a" });
        const commands = restoreCommands(model.get("chart-state"), {
            hidden: ["b"],
            selection: [{ seriesId: "a", index: 1 }],
        });
        expect(model.run("batch", { commands })).toMatchObject({ ok: true });
        expect(model.get("selection")).toEqual([{ seriesId: "a", index: 1 }]);
    });

    it("is JSON: an untrusted target goes through dispatch, and a bad one is refused whole", () => {
        const { model } = createFixture();
        const before = model.get("chart-state");
        const commands = restoreCommands(before, {
            viewport: { x: [0, 500_000], nope: [0, 1] },
            hidden: ["a"],
        });
        const result = model.dispatch(
            JSON.parse(
                JSON.stringify({ command: "batch", payload: { commands } }),
            ),
        );
        expect(result).toMatchObject({
            ok: false,
            error: {
                code: "not_found",
                path: "/payload/commands/1/payload/axisId",
            },
        });
        expect(model.get("chart-state")).toBe(before);
    });

    it("restores a brush on two axes", () => {
        const { model } = createFixture();
        const brush = {
            ranges: [
                { axisId: "x", range: [1000, 2000] },
                { axisId: "y", range: [0, 1] },
            ],
        } as const;
        const commands = restoreCommands(model.get("chart-state"), { brush });
        expect(commands).toEqual([{ command: "brush.set", payload: brush }]);
        model.run("batch", { commands });
        expect(model.get("brush")).toEqual(brush);
        expect(restoreCommands(model.get("chart-state"), { brush })).toEqual(
            [],
        );
    });
});

describe("restoreCommands and follow", () => {
    it("says viewport.follow after the zooms, so a zoom cannot undo it", () => {
        const { model } = createFixture();
        // a live view: zoomed to the end, then told to follow
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 300_000] });
        model.run("viewport.follow", { axisId: "x" });
        const saved = model.get("chart-state");
        expect(saved.follow).toEqual(["x"]);
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 200_000] });
        expect(model.get("follow")).toEqual([]);

        const commands = restoreCommands(model.get("chart-state"), saved);
        expect(commands.map((entry) => entry.command)).toEqual([
            "viewport.zoom",
            "viewport.follow",
        ]);
        expect(commands[1]).toEqual({
            command: "viewport.follow",
            payload: { axisId: "x", follow: true },
        });
        expect(model.run("batch", { commands }).ok).toBe(true);
        expect(model.get("follow")).toEqual(["x"]);
        expect(model.get("viewport").x).toEqual(saved.viewport.x);
        expect(restoreCommands(model.get("chart-state"), saved)).toEqual([]);
    });

    it("stops following an axis the target does not list, even where a zoom would start it", () => {
        const { model } = createFixture();
        model.run("viewport.zoom", { axisId: "x", domain: [100_000, 200_000] });
        const commands = restoreCommands(model.get("chart-state"), {
            viewport: { x: [799_000, 999_000] },
            follow: [],
        });
        expect(commands).toEqual([
            {
                command: "viewport.zoom",
                payload: { axisId: "x", domain: [799_000, 999_000] },
            },
            {
                command: "viewport.follow",
                payload: { axisId: "x", follow: false },
            },
        ]);
        model.run("batch", { commands });
        expect(model.get("viewport").x).toEqual([799_000, 999_000]);
        expect(model.is("axis-following", { axisId: "x" })).toBe(false);
    });

    it("changes only the flag when the domain is already there; left out, follow is left as it is", () => {
        const { model } = createFixture();
        model.run("viewport.zoom", { axisId: "x", domain: [799_000, 999_000] });
        expect(model.get("follow")).toEqual(["x"]);
        const state = model.get("chart-state");
        expect(restoreCommands(state, { follow: [] })).toEqual([
            {
                command: "viewport.follow",
                payload: { axisId: "x", follow: false },
            },
        ]);
        expect(restoreCommands(state, { follow: ["x"] })).toEqual([]);
        expect(restoreCommands(state, { viewport: state.viewport })).toEqual(
            [],
        );
    });
});
