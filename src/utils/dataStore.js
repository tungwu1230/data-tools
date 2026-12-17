import Papa from "papaparse";
import { computeMerge } from "./csv.js";
import { analyzeDataQuality } from "./quality.js";
import { computeExploreAnalysis } from "./exploreAnalysis.js";

// How many rows the main thread gets to show (Step 1 sheet, Step 4 preview).
export const PREVIEW_ROWS = 100;

// The data worker's state: every uploaded file's full rows and the latest
// merged Dataset live here, inside the worker, and never cross to the main
// thread in full. The main thread refers to them by id (fileId / mergeId) and
// only receives small summaries: headers, counts and the first PREVIEW_ROWS
// rows. Before this, every merge cloned all rows into the worker and the
// whole result back out, which at 200k rows cost more than the merge itself.
//
// Kept free of worker APIs (no self/postMessage) so it can be unit-tested.
export function createDataStore() {
  const files = new Map(); // fileId -> { id, name, headers, rows: [[...]] }
  let latest = null; // { id, dataset } — only the newest merge is kept
  let mergeSeq = 0;

  function getMerged(mergeId) {
    if (!latest || latest.id !== mergeId) throw new Error("合併結果已過期，請重新進入預覽步驟。");
    return latest.dataset;
  }

  return {
    // rows are arrays aligned with headers (see parseCsvText). The preview
    // goes back to the UI as objects keyed by header, the shape it renders.
    addFile(id, name, headers, rows) {
      files.set(id, { id, name, headers, rows });
      const previewRows = rows.slice(0, PREVIEW_ROWS).map((r) => {
        const o = {};
        headers.forEach((h, i) => {
          if (r[i] !== undefined) o[h] = r[i];
        });
        return o;
      });
      return { headers, rowCount: rows.length, previewRows };
    },

    removeFile(id) {
      files.delete(id);
    },

    hasFile(id) {
      return files.has(id);
    },

    merge({ baseFileId, otherIds, outputCols, joinConfig, joinType }) {
      const baseFile = files.get(baseFileId) || null;
      const others = otherIds.map((id) => files.get(id)).filter(Boolean);
      const dataset = computeMerge(baseFile, others, outputCols, joinConfig, joinType);
      if (!dataset) {
        latest = null;
        return null;
      }
      latest = { id: ++mergeSeq, dataset };
      return {
        mergeId: latest.id,
        columns: dataset.columns,
        warnings: dataset.warnings,
        total: dataset.total,
        previewRows: dataset.rows.slice(0, PREVIEW_ROWS).map((r) => dataset.rowObject(r)),
      };
    },

    quality(mergeId) {
      return analyzeDataQuality(getMerged(mergeId));
    },

    // Dataset.toMatrix() yields [labels, ...rows]; Papa turns it into CSV.
    csv(mergeId) {
      return Papa.unparse(getMerged(mergeId).toMatrix());
    },

    // Tab-separated, for pasting into Excel / Google Sheets.
    tsv(mergeId) {
      return getMerged(mergeId).toMatrix().map((row) => row.join("\t")).join("\n");
    },

    explore({ fileAId, colA, typeA, fileBId, colB, typeB }) {
      return computeExploreAnalysis({
        fileA: files.get(fileAId) || null,
        colA,
        typeA,
        fileB: fileBId ? files.get(fileBId) || null : null,
        colB,
        typeB,
      });
    },
  };
}
