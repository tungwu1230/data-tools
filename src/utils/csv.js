import Papa from "papaparse";
import { Dataset, columnsFromOutputCols } from "./dataset.js";

const PARSE_CHUNK_SIZE = 1024 * 1024; // characters per Papa chunk → one progress update per ~1 MB

// Papa's header:true renames repeated header names ("a", "a" -> "a", "a_1").
// We parse with header:false (much faster: no object per row), so do the same
// renaming here to keep column names identical to what users saw before.
function dedupeHeaders(raw) {
  const counts = new Map();
  const used = new Set();
  return raw.map((h) => {
    const name0 = h == null ? "" : String(h);
    const count = counts.get(name0) || 0;
    counts.set(name0, count + 1);
    let name = count > 0 ? `${name0}_${count}` : name0;
    while (used.has(name)) name = `${name}_${count}`;
    used.add(name);
    return name;
  });
}

// Parses CSV text synchronously, in chunks so the caller can report progress.
// Runs inside the data worker (see workers/dataWorker.js), never on the main
// thread. Rows come back as arrays aligned with `headers` (row[i] is the value
// of headers[i]; a short row leaves the missing cells undefined, extra cells
// past the last header are ignored by every reader). Arrays parse about twice
// as fast as Papa's header:true objects and take far less memory.
export function parseCsvText(text, onProgress) {
  let headers = null;
  const rows = [];
  Papa.parse(text, {
    header: false,
    skipEmptyLines: true,
    chunkSize: PARSE_CHUNK_SIZE,
    chunk: (res) => {
      let i = 0;
      if (headers === null && res.data.length > 0) {
        headers = dedupeHeaders(res.data[0]);
        i = 1;
      }
      for (; i < res.data.length; i++) rows.push(res.data[i]);
      if (onProgress && text.length > 0) onProgress(Math.min(1, res.meta.cursor / text.length));
    },
  });
  return { headers: headers || [], rows };
}

// Index of a header name in a file's headers (files hold array rows).
function colIndex(file, name) {
  return file.headers.indexOf(name);
}

export function computeMerge(baseFile, others, outputCols, joinConfig, joinType = "left", matchCounts = {}) {
  if (!baseFile || outputCols.length === 0) return null;
  const warnings = [];
  const maps = {};

  const activeOthers = others.filter((f) => {
    const cfg = joinConfig[f.id];
    if (!cfg || !cfg.theirKey || !cfg.baseKey) {
      warnings.push(`「${f.name}」尚未設定比對欄位，來自這份檔案的欄位將全部留空。`);
      return false;
    }
    return true;
  });

  activeOthers.forEach((f) => {
    const cfg = joinConfig[f.id];
    const map = new Map();
    let dup = 0;
    const keyIdx = colIndex(f, cfg.theirKey);
    f.rows.forEach((r, idx) => {
      const k = keyIdx < 0 ? undefined : r[keyIdx];
      if (k === undefined || k === "") return;
      if (map.has(k)) {
        dup++;
      } else {
        map.set(k, { row: r, idx, used: false });
      }
    });
    if (dup > 0) warnings.push(`「${f.name}」的比對欄位「${cfg.theirKey}」有 ${dup} 筆重複值，合併時只取第一筆相符的資料。`);
    matchCounts[f.id] = 0;
    maps[f.id] = { map, cfg, file: f, baseKeyIdx: colIndex(baseFile, cfg.baseKey) };
  });

  const resultRows = [];

  // Where each output column reads from: [fileId, index in that file's rows].
  // Resolved once instead of a property lookup per cell. A combined key column
  // (foldedKeys, see outputColumns.js) also lists where each other file keeps
  // its key, for the outer-join rows that have no base row to read from.
  const fileById = new Map([[baseFile.id, baseFile], ...activeOthers.map((f) => [f.id, f])]);
  const sources = outputCols.map((oc) => {
    const f = fileById.get(oc.fileId);
    const foldedIdx = new Map();
    for (const k of oc.foldedKeys || []) {
      const file = fileById.get(k.fileId);
      if (file) foldedIdx.set(k.fileId, colIndex(file, k.column));
    }
    return { fileId: oc.fileId, idx: f ? colIndex(f, oc.column) : -1, foldedIdx };
  });
  const width = sources.length;

  // Process baseFile rows
  baseFile.rows.forEach((baseRow) => {
    let allOthersMatched = true;
    const matchedEntries = {};

    activeOthers.forEach((f) => {
      const entry = maps[f.id];
      const baseKeyVal = entry.baseKeyIdx < 0 ? undefined : baseRow[entry.baseKeyIdx];
      const matchObj = baseKeyVal !== undefined && baseKeyVal !== "" ? entry.map.get(baseKeyVal) : undefined;
      if (matchObj) {
        matchCounts[f.id]++;
        matchObj.used = true;
        matchedEntries[f.id] = matchObj.row;
      } else {
        allOthersMatched = false;
      }
    });

    if (joinType === "inner" && activeOthers.length > 0 && !allOthersMatched) {
      return;
    }

    const out = new Array(width);
    for (let c = 0; c < width; c++) {
      const { fileId, idx } = sources[c];
      const src = fileId === baseFile.id ? baseRow : matchedEntries[fileId];
      out[c] = src && idx >= 0 ? (src[idx] ?? "") : "";
    }
    resultRows.push(out);
  });

  // If Full Outer Join, add unmatched rows from secondary files
  if (joinType === "outer") {
    activeOthers.forEach((f) => {
      const entry = maps[f.id];
      if (!entry) return;
      const readIdx = sources.map((s) => (s.fileId === f.id ? s.idx : (s.foldedIdx.get(f.id) ?? -1)));
      entry.map.forEach(({ row: otherRow, used }) => {
        if (!used) {
          const out = new Array(width);
          for (let c = 0; c < width; c++) {
            const idx = readIdx[c];
            out[c] = idx >= 0 ? (otherRow[idx] ?? "") : "";
          }
          resultRows.push(out);
        }
      });
    });
  }

  const columns = columnsFromOutputCols(outputCols);
  return new Dataset({ columns, rows: resultRows, warnings });
}
