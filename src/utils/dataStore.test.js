import { describe, it, expect } from "vitest";
import { createDataStore, PREVIEW_ROWS } from "./dataStore.js";
import { parseCsvText } from "./csv.js";

function rowsOf(n, f) {
  return Array.from({ length: n }, (_, i) => f(i));
}

describe("parseCsvText", () => {
  it("parses headers and rows, skipping empty lines", () => {
    const { headers, rows } = parseCsvText("id,name\n1,a\n\n2,b\n");
    expect(headers).toEqual(["id", "name"]);
    expect(rows).toEqual([["1", "a"], ["2", "b"]]);
  });

  it("renames repeated headers the way Papa's header mode does", () => {
    const { headers, rows } = parseCsvText("a,a,b,a\n1,2,3,4\n");
    expect(headers).toEqual(["a", "a_1", "b", "a_2"]);
    expect(rows).toEqual([["1", "2", "3", "4"]]);
  });

  it("keeps short rows short (missing cells read as undefined)", () => {
    const { rows } = parseCsvText("a,b,c\n1,2\n");
    expect(rows[0][2]).toBeUndefined();
  });

  it("gives the same result across chunk boundaries and reports progress up to 1", () => {
    const text = "id,v\n" + rowsOf(60000, (i) => `${i},value_${i}`).join("\n");
    const progress = [];
    const { headers, rows } = parseCsvText(text, (p) => progress.push(p));
    expect(headers).toEqual(["id", "v"]);
    expect(rows).toHaveLength(60000);
    expect(rows[0]).toEqual(["0", "value_0"]);
    expect(rows[59999]).toEqual(["59999", "value_59999"]);
    expect(progress.length).toBeGreaterThan(0);
    expect(progress[progress.length - 1]).toBe(1);
  });
});

describe("createDataStore", () => {
  function setup() {
    const store = createDataStore();
    const a = store.addFile("A", "a.csv", ["id", "x"], rowsOf(250, (i) => [String(i), `a${i}`]));
    store.addFile("B", "b.csv", ["id", "y"], rowsOf(10, (i) => [String(i), `b${i}`]));
    const outputCols = [
      { id: "A::id", fileId: "A", fileName: "a.csv", column: "id" },
      { id: "A::x", fileId: "A", fileName: "a.csv", column: "x" },
      { id: "B::y", fileId: "B", fileName: "b.csv", column: "y" },
    ];
    const joinConfig = { B: { theirKey: "id", baseKey: "id" } };
    return { store, a, outputCols, joinConfig };
  }

  it("addFile returns a light summary with a capped preview", () => {
    const { a } = setup();
    expect(a.rowCount).toBe(250);
    expect(a.headers).toEqual(["id", "x"]);
    expect(a.previewRows).toHaveLength(PREVIEW_ROWS);
    expect(a.previewRows[2]).toEqual({ id: "2", x: "a2" }); // UI gets objects keyed by header
  });

  it("merge returns a summary, keeps full rows for quality and export", () => {
    const { store, outputCols, joinConfig } = setup();
    const summary = store.merge({ baseFileId: "A", otherIds: ["B"], outputCols, joinConfig, joinType: "left" });
    expect(summary.total).toBe(250);
    expect(summary.previewRows).toHaveLength(PREVIEW_ROWS);
    expect(summary.previewRows[3]).toEqual({ "A::id": "3", "A::x": "a3", "B::y": "b3" });
    expect(summary.columns.map((c) => c.label)).toEqual(["id", "x", "y"]);

    const q = store.quality(summary.mergeId);
    expect(q.totalRows).toBe(250);

    const csv = store.csv(summary.mergeId).split(/\r?\n/);
    expect(csv[0]).toBe("id,x,y");
    expect(csv).toHaveLength(251);
    expect(store.tsv(summary.mergeId).split("\n")[1]).toBe("0\ta0\tb0");
  });

  it("only the newest merge is kept; older ids are rejected", () => {
    const { store, outputCols, joinConfig } = setup();
    const first = store.merge({ baseFileId: "A", otherIds: ["B"], outputCols, joinConfig, joinType: "left" });
    const second = store.merge({ baseFileId: "A", otherIds: ["B"], outputCols, joinConfig, joinType: "inner" });
    expect(second.total).toBe(10);
    expect(() => store.quality(first.mergeId)).toThrow();
    expect(store.quality(second.mergeId).totalRows).toBe(10);
  });

  it("removeFile drops the worker's copy", () => {
    const { store } = setup();
    store.removeFile("B");
    expect(store.hasFile("B")).toBe(false);
    expect(store.hasFile("A")).toBe(true);
  });

  it("explore computes distributions from the stored rows", () => {
    const { store } = setup();
    const single = store.explore({ fileAId: "A", colA: "id", typeA: "auto", fileBId: null, colB: null, typeB: "auto" });
    expect(single.distA.total).toBe(250);
    expect(single.comparing).toBe(false);

    const pair = store.explore({ fileAId: "A", colA: "id", typeA: "auto", fileBId: "A", colB: "x", typeB: "auto" });
    expect(pair.sameFile).toBe(true);
    expect(pair.pairwise.kind).toBe("grouped");
  });

  it("suggestColumn reads an uploaded file or the latest result, null once it is gone", () => {
    const { store } = setup();
    store.addFile("S", "s.csv", ["id", "level"], [["a", "1"], ["b", "1"], ["c", "1"], ["d", "2"]]);
    expect(store.suggestColumn("S")).toBe("level");
    expect(store.suggestColumn("result:99")).toBe(null);
  });
});
