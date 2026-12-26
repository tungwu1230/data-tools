import { describe, it, expect } from "vitest";
import { changedGroups } from "./columns.js";

const col = (fileId, column) => ({ fileId, column });
const selections = { a: new Set(["id", "x"]), b: new Set(["id"]) };

describe("changedGroups", () => {
  const rows = [[col("a", "id"), col("b", "id")], [col("a", "x")], [col("a", "y")]];

  it("leaves out rows that are already in the wanted state", () => {
    expect(changedGroups(rows, true, selections)).toEqual([[col("a", "y")]]);
    expect(changedGroups(rows, false, selections)).toEqual([rows[0], rows[1]]);
  });

  it("keeps only the changing half of a partly ticked combined key", () => {
    const partial = { a: new Set(["id"]), b: new Set() };
    expect(changedGroups([rows[0]], true, partial)).toEqual([[col("b", "id")]]);
  });

  it("ignores columns of a removed file", () => {
    expect(changedGroups([[col("gone", "id")]], true, selections)).toEqual([]);
  });
});
