import { describe, it, expect } from "vitest";
import { buildOutputCols, linkedColumns, arrayMove } from "./outputColumns.js";

const f = (id, name, headers) => ({ id, name, headers });
const sel = (cols) => new Set(cols);

const files = [
  f("a", "a.csv", ["x", "y", "z"]),
  f("b", "b.csv", ["x", "w"]),
];

describe("buildOutputCols — membership & natural order", () => {
  it("includes only selected columns", () => {
    const out = buildOutputCols(files, { a: sel(["x", "z"]), b: sel(["w"]) });
    expect(out.map((o) => o.id)).toEqual(["a::x", "a::z", "b::w"]);
  });

  it("natural order is file order then header order", () => {
    const out = buildOutputCols(files, { a: sel(["z", "x"]), b: sel(["x"]) });
    // selections Set order is ignored; iteration follows files→headers
    expect(out.map((o) => o.id)).toEqual(["a::x", "a::z", "b::x"]);
  });

  it("carries file/column metadata and defaults outputName to the column", () => {
    const out = buildOutputCols(files, { a: sel(["x"]) });
    expect(out[0]).toMatchObject({
      id: "a::x",
      fileId: "a",
      fileName: "a.csv",
      column: "x",
      outputName: "x",
    });
  });

  it("empty selections ⇒ empty list", () => {
    expect(buildOutputCols(files, {})).toEqual([]);
  });
});

describe("buildOutputCols — rename overlay", () => {
  it("applies a rename when present, else the original column", () => {
    const out = buildOutputCols(files, { a: sel(["x", "y"]) }, [], { "a::y": "Y!" });
    expect(out.map((o) => o.outputName)).toEqual(["x", "Y!"]);
  });

  it("a renamed-then-reset column (overlay entry removed) falls back to original", () => {
    const out = buildOutputCols(files, { a: sel(["x"]) }, [], {});
    expect(out[0].outputName).toBe("x");
  });

  it("tolerates stale rename entries for deselected columns", () => {
    const out = buildOutputCols(files, { a: sel(["x"]) }, [], { "a::z": "ghost" });
    expect(out.map((o) => o.id)).toEqual(["a::x"]);
    expect(out[0].outputName).toBe("x");
  });
});

describe("buildOutputCols — order overlay (the order-wipe fix)", () => {
  it("orderPrefs reorders surviving columns; unlisted ones append in natural order", () => {
    const out = buildOutputCols(files, { a: sel(["x", "y", "z"]) }, ["a::z", "a::x"]);
    // z and x from prefs (still selected), then y (newly selected) appended
    expect(out.map((o) => o.id)).toEqual(["a::z", "a::x", "a::y"]);
  });

  it("reorder survives a later selection change — the bug that was previously wiped", () => {
    // user reordered z ahead of x
    let out = buildOutputCols(files, { a: sel(["x", "y", "z"]) }, ["a::z", "a::x", "a::y"]);
    expect(out.map((o) => o.id)).toEqual(["a::z", "a::x", "a::y"]);
    // now toggle a NEW column on (b::w). Old reordering must survive.
    out = buildOutputCols(
      files,
      { a: sel(["x", "y", "z"]), b: sel(["w"]) },
      ["a::z", "a::x", "a::y"]
    );
    expect(out.map((o) => o.id)).toEqual(["a::z", "a::x", "a::y", "b::w"]);
  });

  it("a deselected-then-reselected column returns to its old place (not appended)", () => {
    let out = buildOutputCols(files, { a: sel(["x", "y", "z"]) }, ["a::z", "a::x", "a::y"]);
    // deselect y
    out = buildOutputCols(files, { a: sel(["x", "z"]) }, ["a::z", "a::x", "a::y"]);
    expect(out.map((o) => o.id)).toEqual(["a::z", "a::x"]);
    // reselect y — comes back to its slot, not the end
    out = buildOutputCols(files, { a: sel(["x", "y", "z"]) }, ["a::z", "a::x", "a::y"]);
    expect(out.map((o) => o.id)).toEqual(["a::z", "a::x", "a::y"]);
  });

  it("ignores orderPrefs ids that are no longer selected (stale-tolerant)", () => {
    const out = buildOutputCols(files, { a: sel(["x"]) }, ["a::ghost", "a::x"]);
    expect(out.map((o) => o.id)).toEqual(["a::x"]);
  });
});

describe("arrayMove", () => {
  it("moves an item forwards and backwards without mutating the input", () => {
    const a = ["a", "b", "c", "d"];
    expect(arrayMove(a, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(arrayMove(a, 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(a).toEqual(["a", "b", "c", "d"]);
  });
});

describe("buildOutputCols — join keys as one column (keyPairs)", () => {
  const three = [
    f("a", "a.csv", ["name", "id"]),
    f("b", "b.csv", ["code", "city"]),
    f("c", "c.csv", ["id", "level"]),
  ];
  const all = { a: sel(["name", "id"]), b: sel(["code", "city"]), c: sel(["id", "level"]) };
  const pair = (fileId, column, baseColumn = "id") => ({ fileId, column, baseFileId: "a", baseColumn });

  it("folds every other file's key into the base key, whatever it is called", () => {
    const out = buildOutputCols(three, all, [], {}, [pair("b", "code"), pair("c", "id")]);
    expect(out.map((o) => o.id)).toEqual(["a::name", "a::id", "b::city", "c::level"]);
    expect(out[1].foldedKeys).toEqual([
      { fileId: "b", fileName: "b.csv", column: "code" },
      { fileId: "c", fileName: "c.csv", column: "id" },
    ]);
    expect(out[0]).not.toHaveProperty("foldedKeys");
  });

  it("keeps separate combined columns when files match on different base columns", () => {
    const out = buildOutputCols(three, all, [], {}, [pair("b", "code", "name"), pair("c", "id")]);
    expect(out.map((o) => o.id)).toEqual(["a::name", "a::id", "b::city", "c::level"]);
    expect(out.map((o) => o.foldedKeys?.[0].fileId)).toEqual(["b", "c", undefined, undefined]);
  });

  it("stays in the output while any of its keys is selected, and leaves when none is", () => {
    const pairs = [pair("b", "code")];
    const onlyOther = buildOutputCols(three, { a: sel([]), b: sel(["code"]) }, [], {}, pairs);
    expect(onlyOther.map((o) => o.id)).toEqual(["a::id"]);
    expect(buildOutputCols(three, { a: sel(["name"]), b: sel(["city"]) }, [], {}, pairs).map((o) => o.id)).toEqual([
      "a::name",
      "b::city",
    ]);
  });

  it("keeps renames and order, ignoring a folded key's own until the keys are split again", () => {
    const order = ["b::code", "a::id", "a::name"];
    const names = { "a::id": "ID", "b::code": "B code" };
    const joined = buildOutputCols(three, { a: all.a, b: all.b }, order, names, [pair("b", "code")]);
    expect(joined.map((o) => o.outputName)).toEqual(["ID", "name", "city"]);
    const split = buildOutputCols(three, { a: all.a, b: all.b }, order, names);
    expect(split.map((o) => o.outputName)).toEqual(["B code", "ID", "name", "city"]);
  });

  it("linkedColumns returns every key of a combined column, or the column itself", () => {
    const pairs = [pair("b", "code"), pair("c", "id")];
    const group = [
      { fileId: "a", column: "id" },
      { fileId: "b", column: "code" },
      { fileId: "c", column: "id" },
    ];
    expect(linkedColumns(pairs, "a", "id")).toEqual(group);
    expect(linkedColumns(pairs, "c", "id")).toEqual(group);
    expect(linkedColumns(pairs, "c", "level")).toEqual([{ fileId: "c", column: "level" }]);
  });
});
