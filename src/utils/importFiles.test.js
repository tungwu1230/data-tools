import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { importFiles } from "./importFiles.js";

const file = (name) => ({ name });
const summary = { headers: ["id"], rowCount: 1, previewRows: [{ id: "1" }], encoding: "UTF-8", garbled: false };

// a data worker that can't read files whose name starts with "bad"
function fakeWorker() {
  return vi.fn(async (type, payload, options) => {
    if (type !== "parse") return undefined;
    options.onProgress(0.5);
    if (payload.file.name.startsWith("bad")) throw new Error("unreadable");
    return summary;
  });
}

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

describe("importFiles", () => {
  it("keeps the files that work and names the one that failed", async () => {
    const request = fakeWorker();
    const { added, failed } = await importFiles(request, [file("a.csv"), file("bad.csv"), file("c.CSV")]);
    expect(added.map((f) => f.name)).toEqual(["a.csv", "c.CSV"]);
    expect(added[0]).toMatchObject(summary);
    expect(new Set(added.map((f) => f.id)).size).toBe(2);
    expect(failed).toEqual([{ name: "bad.csv", reason: "read" }]);
  });

  it("frees the worker's copy of the failed file only", async () => {
    const request = fakeWorker();
    await importFiles(request, [file("a.csv"), file("bad.csv")]);
    const badId = request.mock.calls.find(([, p]) => p.file?.name === "bad.csv")[1].fileId;
    const removed = request.mock.calls.filter(([type]) => type === "removeFile");
    expect(removed.map(([, p]) => p.fileId)).toEqual([badId]);
  });

  it("skips files that are not CSV without sending them to the worker", async () => {
    const request = fakeWorker();
    const { added, failed } = await importFiles(request, [file("book.xlsx"), file("a.csv")]);
    expect(added.map((f) => f.name)).toEqual(["a.csv"]);
    expect(failed).toEqual([{ name: "book.xlsx", reason: "type" }]);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("reports progress over the CSV files", async () => {
    const seen = [];
    await importFiles(fakeWorker(), [file("x.txt"), file("a.csv"), file("b.csv")], (s) => seen.push(s));
    expect(seen).toEqual([
      { name: "a.csv", index: 0, count: 2, progress: 0 },
      { name: "a.csv", index: 0, count: 2, progress: 0.5 },
      { name: "b.csv", index: 1, count: 2, progress: 0 },
      { name: "b.csv", index: 1, count: 2, progress: 0.5 },
    ]);
  });

  it("returns empty lists when nothing was picked", async () => {
    expect(await importFiles(fakeWorker(), null)).toEqual({ added: [], failed: [] });
  });
});
