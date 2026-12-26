import { nextId } from "./ids.js";

const isCsv = (file) => file.name.toLowerCase().endsWith(".csv");

// Reads a batch of files one by one through the data worker. A file that can't
// be used is reported by name and never stops the rest of the batch.
//
// Returns { added, failed }:
//   added  — light file entries (see useCsvFiles), in the order they were picked
//   failed — [{ name, reason }], reason is "type" (not a .csv) or "read"
// onStatus({ name, index, count, progress }) covers the CSV files only.
export async function importFiles(request, inputFiles, onStatus = () => {}) {
  const list = Array.from(inputFiles || []);
  const csvFiles = list.filter(isCsv);
  const added = [];
  const failed = list.filter((f) => !isCsv(f)).map((f) => ({ name: f.name, reason: "type" }));
  for (const [index, file] of csvFiles.entries()) {
    const id = nextId();
    const status = { name: file.name, index, count: csvFiles.length };
    onStatus({ ...status, progress: 0 });
    try {
      const { headers, rowCount, previewRows, encoding, garbled } = await request(
        "parse",
        { fileId: id, file },
        { onProgress: (progress) => onStatus({ ...status, progress }) },
      );
      added.push({ id, name: file.name, headers, rowCount, previewRows, encoding, garbled });
    } catch (err) {
      console.error(err);
      failed.push({ name: file.name, reason: "read" });
      request("removeFile", { fileId: id }).catch(() => {}); // free whatever the worker kept of it
    }
  }
  return { added, failed };
}
