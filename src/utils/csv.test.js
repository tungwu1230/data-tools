import { describe, it, expect } from "vitest";
import { computeMerge } from "./csv.js";

// file shape: { id, name, headers, rows } with rows as arrays aligned to headers
// (what parseCsvText produces). Tests write rows as objects for readability.
const file = (id, name, headers, rows) => ({
  id,
  name,
  headers,
  rows: rows.map((r) => headers.map((h) => r[h])),
});

// output column shape: { id, fileId, fileName, column, outputName }
const oc = (id, fileId, fileName, column, outputName = column) => ({
  id,
  fileId,
  fileName,
  column,
  outputName,
});

const base = file("base", "base.csv", ["id", "name"], [
  { id: "1", name: "Alice" },
  { id: "2", name: "Bob" },
]);
const other = file("other", "other.csv", ["id", "city"], [{ id: "1", city: "Taipei" }]);

const outputCols = [
  oc("base::id", "base", "base.csv", "id"),
  oc("base::name", "base", "base.csv", "name"),
  oc("other::city", "other", "other.csv", "city"),
];
const joinConfig = { other: { theirKey: "id", baseKey: "id" } };

describe("computeMerge — returns a Dataset keyed by column id", () => {
  it("returns null without a base file or output columns", () => {
    expect(computeMerge(null, [other], outputCols, joinConfig)).toBeNull();
    expect(computeMerge(base, [other], [], joinConfig)).toBeNull();
  });

  it("left join keeps all base rows; blanks unmatched other columns", () => {
    const ds = computeMerge(base, [other], outputCols, joinConfig, "left");
    expect(ds.total).toBe(2);
    expect(ds.rowObject(ds.rows[0])).toEqual({
      "base::id": "1",
      "base::name": "Alice",
      "other::city": "Taipei",
    });
    expect(ds.rowObject(ds.rows[1])).toEqual({
      "base::id": "2",
      "base::name": "Bob",
      "other::city": "",
    });
    expect(ds.columns.map((c) => c.label)).toEqual(["id", "name", "city"]);
    expect(ds.toMatrix()).toEqual([
      ["id", "name", "city"],
      ["1", "Alice", "Taipei"],
      ["2", "Bob", ""],
    ]);
  });

  it("inner join drops base rows with no match in any other file", () => {
    const ds = computeMerge(base, [other], outputCols, joinConfig, "inner");
    expect(ds.total).toBe(1);
    expect(ds.rowObject(ds.rows[0])["base::name"]).toBe("Alice");
  });

  it("outer join keeps all base rows and appends unmatched other rows", () => {
    const o = file("other", "other.csv", ["id", "city"], [
      { id: "1", city: "Taipei" }, // matches Alice
      { id: "9", city: "Tainan" }, // no base match → appended
    ]);
    const ds = computeMerge(base, [o], outputCols, joinConfig, "outer");
    // 2 base rows + 1 unmatched other row
    expect(ds.total).toBe(3);
    const appended = ds.rowObject(ds.rows[2]);
    expect(appended["other::city"]).toBe("Tainan");
    expect(appended["base::name"]).toBe(""); // base columns blank for appended row
  });

  it("warns on duplicate keys in an other file, keeping the first match", () => {
    const dupOther = file("other", "other.csv", ["id", "city"], [
      { id: "1", city: "Taipei" },
      { id: "1", city: "Kaohsiung" },
    ]);
    const ds = computeMerge(base, [dupOther], outputCols, joinConfig, "left");
    expect(ds.rowObject(ds.rows[0])["other::city"]).toBe("Taipei"); // first wins
    expect(ds.warnings.some((w) => w.includes("重複值"))).toBe(true);
  });

  it("warns and blanks a file that has no join config", () => {
    const ds = computeMerge(base, [other], outputCols, {}, "left");
    expect(ds.rowObject(ds.rows[0])["other::city"]).toBe("");
    expect(ds.warnings.some((w) => w.includes("尚未設定比對欄位"))).toBe(true);
  });
});

describe("computeMerge — duplicate output labels (the collision fix)", () => {
  it("keeps both same-named columns instead of overwriting", () => {
    const b = file("base", "base.csv", ["id", "name"], [{ id: "1", name: "Alice" }]);
    const o = file("other", "other.csv", ["id", "name"], [{ id: "1", name: "Alice-Other" }]);
    const cols = [
      oc("base::id", "base", "base.csv", "id"),
      oc("base::name", "base", "base.csv", "name", "name"),
      oc("other::name", "other", "other.csv", "name", "name"), // same label "name"
    ];
    const ds = computeMerge(b, [o], cols, { other: { theirKey: "id", baseKey: "id" } }, "left");
    // both values survive — no overwrite
    expect(ds.rowObject(ds.rows[0])["base::name"]).toBe("Alice");
    expect(ds.rowObject(ds.rows[0])["other::name"]).toBe("Alice-Other");
    // matrix has two "name" headers, both populated
    expect(ds.toMatrix()).toEqual([
      ["id", "name", "name"],
      ["1", "Alice", "Alice-Other"],
    ]);
    expect(ds.warnings.some((w) => w.includes("重複"))).toBe(true);
  });

  it("rename changes the label but the row stays keyed by the stable id", () => {
    const b = file("base", "base.csv", ["id", "name"], [{ id: "1", name: "Alice" }]);
    const cols = [
      oc("base::id", "base", "base.csv", "id"),
      oc("base::name", "base", "base.csv", "name", "姓名"), // renamed
    ];
    const ds = computeMerge(b, [], cols, {}, "left");
    expect(ds.columns.map((c) => c.label)).toEqual(["id", "姓名"]);
    expect(ds.rowObject(ds.rows[0])["base::name"]).toBe("Alice");
    expect(ds.cell(ds.rows[0], "base::name")).toBe("Alice");
  });
});

describe("computeMerge — join keys combined into one column", () => {
  const orders = file("o", "orders.csv", ["no", "member"], [
    { no: "A1", member: "M1" },
    { no: "A2", member: "M9" }, // no such member
    { no: "A3", member: "" }, // blank key never matches
  ]);
  const members = file("m", "members.csv", ["code", "level"], [
    { code: "M1", level: "gold" },
    { code: "M2", level: "silver" }, // no order
  ]);
  const stores = file("s", "stores.csv", ["who", "store"], [
    { who: "M9", store: "S1" },
    { who: "M3", store: "S2" }, // no order
  ]);
  const key = {
    ...oc("o::member", "o", "orders.csv", "member"),
    foldedKeys: [
      { fileId: "m", fileName: "members.csv", column: "code" },
      { fileId: "s", fileName: "stores.csv", column: "who" },
    ],
  };
  const cols = [oc("o::no", "o", "orders.csv", "no"), key, oc("m::level", "m", "members.csv", "level")];
  const cfg = { m: { baseKey: "member", theirKey: "code" }, s: { baseKey: "member", theirKey: "who" } };
  const body = (type, others = [members]) => computeMerge(orders, others, cols, cfg, type).toMatrix().slice(1);

  it("left: keeps the base value on matched and unmatched rows", () => {
    expect(body("left")).toEqual([
      ["A1", "M1", "gold"],
      ["A2", "M9", ""],
      ["A3", "", ""],
    ]);
  });

  it("inner: only matched rows", () => {
    expect(body("inner")).toEqual([["A1", "M1", "gold"]]);
  });

  it("outer: rows that exist only in an other file show that file's key", () => {
    expect(body("outer", [members, stores])).toEqual([
      ["A1", "M1", "gold"],
      ["A2", "M9", ""],
      ["A3", "", ""],
      ["", "M2", "silver"],
      ["", "M3", ""],
    ]);
  });
});
