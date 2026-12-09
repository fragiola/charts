import { describe, expect, it } from "vitest";
import { createDataTable } from "../../src/data/create-data-table.ts";

describe("createDataTable from rows", () => {
    const rows = [
        { day: new Date(Date.UTC(2026, 0, 1)), city: "Lisbon", sales: 3 },
        { day: new Date(Date.UTC(2026, 0, 2)), city: "Porto", sales: 5 },
        { day: new Date(Date.UTC(2026, 0, 3)), city: "Lisbon", sales: null },
    ];

    it("types each column from its first defined value: dates, strings, numbers", () => {
        const table = createDataTable(rows);
        expect(table.length).toBe(3);
        expect(Object.keys(table.columns)).toEqual(["day", "city", "sales"]);
        expect(table.columns.day).toMatchObject({ type: "time" });
        expect([...(table.columns.day?.values ?? [])]).toEqual([
            Date.UTC(2026, 0, 1),
            Date.UTC(2026, 0, 2),
            Date.UTC(2026, 0, 3),
        ]);
        expect(table.columns.sales?.type).toBe("number");
        expect([...(table.columns.sales?.values ?? [])]).toEqual([
            3,
            5,
            Number.NaN,
        ]);
        expect(table.issues).toEqual([]);
    });

    it("turns strings into indexes of the categories, in order of first appearance", () => {
        const { city } = createDataTable(rows).columns;
        expect(city?.type).toBe("category");
        expect(city?.categories).toEqual(["Lisbon", "Porto"]);
        expect([...(city?.values ?? [])]).toEqual([0, 1, 0]);
    });

    it("reads fields by name or by a function of the row", () => {
        const table = createDataTable(rows, {
            fields: { when: "day", double: (row) => (row.sales ?? 0) * 2 },
        });
        expect(Object.keys(table.columns)).toEqual(["when", "double"]);
        expect(table.columns.when?.type).toBe("time");
        expect([...(table.columns.double?.values ?? [])]).toEqual([6, 10, 0]);
    });

    it("skips leading gaps when it types a column", () => {
        const table = createDataTable([
            { value: null },
            { value: Number.NaN },
            { value: "a" },
        ]);
        expect(table.columns.value?.type).toBe("category");
        expect([...(table.columns.value?.values ?? [])]).toEqual([
            Number.NaN,
            Number.NaN,
            0,
        ]);
    });

    it("has no rows, one row, or a column with no value at all", () => {
        expect(createDataTable([])).toMatchObject({ length: 0, columns: {} });
        expect(
            createDataTable([], { fields: { a: "a" } }).columns.a,
        ).toMatchObject({ type: "number", values: new Float64Array(0) });
        const one = createDataTable([{ a: 1, b: "x" }]);
        expect(one.length).toBe(1);
        expect(one.columns.b?.categories).toEqual(["x"]);
        // every value missing: a column of numbers, all gaps
        const empty = createDataTable([{ a: null }, { a: undefined }]);
        expect(empty.columns.a?.type).toBe("number");
        expect([...(empty.columns.a?.values ?? [])]).toEqual([
            Number.NaN,
            Number.NaN,
        ]);
        expect(empty.issues).toEqual([]);
    });

    it("leaves a value of another type out as a gap, and lists the first of each column", () => {
        const table = createDataTable([
            { a: 1, b: "x" },
            { a: "two", b: 2 },
            { a: 3, b: "y" },
            { a: true, b: "z" },
        ]);
        expect([...(table.columns.a?.values ?? [])]).toEqual([
            1,
            Number.NaN,
            3,
            Number.NaN,
        ]);
        expect(table.columns.b?.categories).toEqual(["x", "y", "z"]);
        expect(table.issues).toEqual([
            { path: "/a/1", message: "is not a number: left out as a gap" },
            { path: "/b/1", message: "is not a string: left out as a gap" },
        ]);
    });

    it("takes a type instead of the inferred one", () => {
        const table = createDataTable(
            [
                { day: "2026-01-05", year: 2025, amount: "12.5" },
                { day: "not a date", year: 2026, amount: "" },
            ],
            { types: { day: "time", year: "category", amount: "number" } },
        );
        expect(table.columns.day?.type).toBe("time");
        expect([...(table.columns.day?.values ?? [])]).toEqual([
            Date.UTC(2026, 0, 5),
            Number.NaN,
        ]);
        expect(table.columns.year?.categories).toEqual(["2025", "2026"]);
        expect([...(table.columns.amount?.values ?? [])]).toEqual([
            12.5,
            Number.NaN,
        ]);
        expect(table.issues.map((issue) => issue.path)).toEqual([
            "/day/1",
            "/amount/1",
        ]);
    });

    it("takes a date that is no instant as a gap, whatever the column's type", () => {
        // found in review: a column read as categories threw a RangeError on it
        const rows = [
            { at: new Date(Number.NaN), value: 1 },
            { at: new Date(Date.UTC(2026, 0, 2)), value: 2 },
        ];
        const table = createDataTable(rows);
        expect(table.columns.at?.type).toBe("time");
        expect([...(table.columns.at?.values ?? [])]).toEqual([
            Number.NaN,
            Date.UTC(2026, 0, 2),
        ]);
        const labels = createDataTable(rows, { types: { at: "category" } });
        expect(labels.columns.at?.categories).toEqual([
            "2026-01-02T00:00:00.000Z",
        ]);
        expect([...(labels.columns.at?.values ?? [])]).toEqual([Number.NaN, 0]);
        expect(labels.issues).toEqual([]);
    });
});

describe("createDataTable from columns", () => {
    it("keeps a Float64Array as it is: no copy", () => {
        const x = Float64Array.of(1, 2, 3);
        const table = createDataTable(
            { x, t: x, y: [4, 5, 6], name: ["a", "b", "a"] },
            { types: { t: "time" } },
        );
        expect(table.length).toBe(3);
        expect(table.columns.x?.values).toBe(x);
        expect(table.columns.t).toMatchObject({ type: "time" });
        expect(table.columns.t?.values).toBe(x);
        expect(table.columns.y?.values).toEqual(Float64Array.of(4, 5, 6));
        expect(table.columns.name?.categories).toEqual(["a", "b"]);
    });

    it("copies other typed arrays, and ends a shorter column in gaps", () => {
        const table = createDataTable({
            a: Int16Array.of(1, 2, 3),
            b: [1],
            c: Float64Array.of(7, 8),
        });
        expect(table.columns.a?.values).toEqual(Float64Array.of(1, 2, 3));
        expect([...(table.columns.b?.values ?? [])]).toEqual([
            1,
            Number.NaN,
            Number.NaN,
        ]);
        expect([...(table.columns.c?.values ?? [])]).toEqual([
            7,
            8,
            Number.NaN,
        ]);
    });
});
