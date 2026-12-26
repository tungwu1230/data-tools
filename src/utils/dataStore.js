import { analysisHeaders } from "./workspace.js";
import { Dataset } from "./dataset.js";
import Papa from "papaparse";
import { computeMerge } from "./csv.js";
import { suggestKeys } from "./joinKeys.js";
import { analyzeDataQuality } from "./quality.js";
import { computeExploreAnalysis, suggestExploreColumn } from "./exploreAnalysis.js";

// How many rows the main thread gets to show (source and result previews).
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
    if (!latest || latest.id !== mergeId) throw new Error("合併結果已過期，請重新整理合併設定。");
    return latest.dataset;
  }

  function analysisFile(id) {
    if (files.has(id)) return files.get(id);
    if (!latest || id !== "result:" + latest.id) return null;
    const { columns, rows } = latest.dataset;
    return { id, name: "輸出結果", headers: analysisHeaders(columns), rows };
  }

  return {
    // rows are arrays aligned with headers (see parseCsvText). The preview
    // goes back to the UI as objects keyed by header, the shape it renders.
    addFile(id, name, headers, rows) {
      files.set(id, { id, name, headers, rows });
      const previewRows = rows.slice(0, PREVIEW_ROWS).map((r) => {
        const o = Object.create(null);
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

    suggestKeys(baseFileId, otherId) {
      return suggestKeys(files.get(baseFileId), files.get(otherId));
    },

    merge({ baseFileId, otherIds, outputCols, joinConfig, joinType }) {
      const baseFile = files.get(baseFileId) || null;
      const others = otherIds.map((id) => files.get(id)).filter(Boolean);
      const matchCounts = {};
      const dataset = computeMerge(baseFile, others, outputCols, joinConfig, joinType, matchCounts);
      if (!dataset) {
        latest = null;
        return null;
      }
      latest = { id: ++mergeSeq, dataset };
      return {
        mergeId: latest.id,
        matchCounts,
        columns: dataset.columns,
        warnings: dataset.warnings,
        total: dataset.total,
        previewRows: dataset.rows.slice(0, PREVIEW_ROWS).map((r) => dataset.rowObject(r)),
      };
    },

    quality(mergeId, fileId) {
      if (fileId) {
        const file = files.get(fileId);
        const columns = file.headers.map(label => ({
          id: fileId + "::" + label, label, fileId, fileName: file.name, originalColumn: label,
        }));
        return analyzeDataQuality(new Dataset({ columns, rows: file.rows }));
      }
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

    suggestColumn(fileId) {
      return suggestExploreColumn(analysisFile(fileId));
    },

    explore({ fileAId, colA, typeA, fileBId, colB, typeB }) {
      return computeExploreAnalysis({
        fileA: analysisFile(fileAId) || null,
        colA,
        typeA,
        fileB: fileBId ? analysisFile(fileBId) || null : null,
        colB,
        typeB,
      });
    },
  };
}
