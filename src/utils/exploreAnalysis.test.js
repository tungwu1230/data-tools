import { describe, it, expect } from "vitest";
import { suggestExploreColumn } from "./exploreAnalysis.js";
import { sampleTables } from "./sampleFiles.js";

// columns: { header: (rowIndex) => value }
const file = (count, columns) => ({
  headers: Object.keys(columns),
  rows: Array.from({ length: count }, (_, i) => Object.values(columns).map((value) => String(value(i)))),
});
const id = (i) => "A" + i;
const skewed = (i) => (i % 5 ? "甲" : "乙");

describe("suggestExploreColumn", () => {
  it("opens the sample files on a column with a shape, not on their IDs", () => {
    const [orders, members] = sampleTables().map((t) => ({ ...t, rows: t.rows.map((r) => r.map(String)) }));
    expect(suggestExploreColumn(orders)).toBe("訂單金額");
    expect(suggestExploreColumn(members)).toBe("居住縣市");
  });

  it("skips text IDs, running numbers, constants and evenly spread categories", () => {
    const columns = { id, no: (i) => i + 1, constant: () => "x", even: (i) => i % 4, skewed };
    expect(suggestExploreColumn(file(100, columns))).toBe("skewed");
  });

  it("skips a column that would mostly be lumped into 其他", () => {
    expect(suggestExploreColumn(file(400, { shop: (i) => "S" + (i % 97), skewed }))).toBe("skewed");
  });

  it("keeps decimal measurements even when every value is different", () => {
    expect(suggestExploreColumn(file(50, { id, weight: (i) => i * i + 0.5 }))).toBe("weight");
  });

  it("falls back to a repeating column, then to the first one with values", () => {
    expect(suggestExploreColumn(file(40, { id, even: (i) => "類別" + (i % 4) }))).toBe("even");
    expect(suggestExploreColumn(file(40, { empty: () => "", id, no: (i) => i }))).toBe("id");
    expect(suggestExploreColumn(file(40, { empty: () => "" }))).toBe("empty");
  });

  it("handles files without rows, columns or a match", () => {
    expect(suggestExploreColumn({ headers: ["a", "b"], rows: [] })).toBe("a");
    expect(suggestExploreColumn({ headers: [], rows: [] })).toBe(null);
    expect(suggestExploreColumn(null)).toBe(null);
  });

  it("samples big files and still finds the column", () => {
    expect(suggestExploreColumn(file(120000, { id, customer: (i) => "C" + (i % 9000), skewed }))).toBe("skewed");
  });
});
