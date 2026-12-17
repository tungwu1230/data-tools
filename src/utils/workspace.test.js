import { describe, it, expect } from "vitest";
import { createDataStore } from "./dataStore.js";
import { recommendKeys, analysisHeaders } from "./workspace.js";
import { buildOutputCols } from "./outputColumns.js";

describe("workspace data", () => {
  it("suggests only exact matches, in base order", () => {
    const base = { headers: ["name", "id"] };
    expect(recommendKeys(base, { headers: ["id", "name"] })).toEqual({ baseKey: "name", theirKey: "name" });
    expect(recommendKeys(base, { headers: ["ID"] })).toEqual({ baseKey: "", theirKey: "" });
  });
  it("disambiguates analysis headers without colliding with literal suffixes", () => {
    expect(analysisHeaders(["id", "id (2)", "id"].map((label) => ({ label })))).toEqual([
      "id",
      "id (2)",
      "id (3)",
    ]);
  });
  function setup() {
    const store = createDataStore();
    const headers = ["id", "value"];
    const files = ["a", "b"].map((id) => ({ id, name: id, headers }));
    store.addFile(
      "a",
      "a",
      headers,
      Array.from({ length: 121 }, (_, i) => [String(i), i ? "x" : ""]),
    );
    store.addFile("b", "b", headers, [
      ["120", "first"],
      ["120", "second"],
      ["200", "unused"],
    ]);
    const outputCols = buildOutputCols(files, { a: new Set(["value"]), b: new Set(["value"]) });
    const merge = (joinType) =>
      store.merge({
        baseFileId: "a",
        otherIds: ["b"],
        outputCols,
        joinConfig: { b: recommendKeys(...files) },
        joinType,
      });
    return { store, merge };
  }
  it.each([
    ["left", 121],
    ["inner", 1],
    ["outer", 122],
  ])("counts matches beyond the preview independently of %s output", (joinType, total) => {
    const { merge } = setup();
    const result = merge(joinType);
    expect(result.matchCounts).toEqual({ b: 1 });
    expect(result.total).toBe(total);
    expect(result.warnings.join(" ")).toContain("重複值");
  });
  it("can inspect the second identically named output without touching the source", () => {
    const { store, merge } = setup();
    const result = merge("inner");
    expect(store.csv(result.mergeId)).toContain("x,first");
    const { distA } = store.explore({ fileAId: "result:" + result.mergeId, colA: "value (2)" });
    expect(JSON.stringify(distA)).toContain("first");
    expect(store.quality(null, "a").colStats[1].emptyCount).toBe(1);
    expect(store.quality(result.mergeId).totalRows).toBe(1);
  });
});
