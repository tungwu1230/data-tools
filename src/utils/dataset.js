// Dataset — the single seam between the merge engine and its consumers
// (preview, CSV export, TSV copy, data-quality report).
//
// It owns the merged-row schema: an ordered list of output columns and the
// merged rows. Each row is an array aligned with `columns` (row[i] belongs to
// columns[i]), and cells are looked up by *column id* (never by display label)
// through cell() / rowObject(). Two output columns may therefore share a
// display label without overwriting each other's data — see CONTEXT.md and
// docs/adr/0001. Arrays instead of { [columnId]: value } objects make the merge
// and every later pass over the rows much cheaper at 100k+ rows.

// Resolve the selection-domain output columns into dataset columns.
// This is the one place that knows the display label = `outputName || column`.
export function columnsFromOutputCols(outputCols) {
  return outputCols.map((oc) => ({
    id: oc.id,
    label: oc.outputName || oc.column,
    fileId: oc.fileId,
    fileName: oc.fileName,
    originalColumn: oc.column,
  }));
}

function duplicateLabelWarnings(columns) {
  const counts = new Map();
  for (const c of columns) counts.set(c.label, (counts.get(c.label) || 0) + 1);
  const dups = [...counts.entries()].filter(([, n]) => n > 1).map(([l]) => l);
  return dups.map(
    (l) => `輸出欄位名稱「${l}」重複，匯出時會出現多個同名欄位（資料不會遺失）。`
  );
}

export class Dataset {
  // columns: [{ id, label, fileId, fileName, originalColumn }]  (ordered)
  // rows:    [[value, ...]]  — one array per row, in `columns` order
  // warnings: operational warnings from the merge (e.g. duplicate join keys)
  constructor({ columns, rows, warnings = [] }) {
    this.columns = columns;
    this.rows = rows;
    this.total = rows.length;
    this.warnings = [...warnings, ...duplicateLabelWarnings(columns)];
    this.indexById = new Map(columns.map((c, i) => [c.id, i]));
  }

  // position of a column id in each row array (-1 if unknown)
  indexOf(columnId) {
    const i = this.indexById.get(columnId);
    return i === undefined ? -1 : i;
  }

  // read one cell by column id; treats missing/undefined as empty string
  cell(row, columnId) {
    const i = this.indexOf(columnId);
    return row && i >= 0 ? row[i] ?? "" : "";
  }

  // one row as { [columnId]: value } — the shape the UI preview renders
  rowObject(row) {
    const out = {};
    this.columns.forEach((c, i) => {
      out[c.id] = row[i] ?? "";
    });
    return out;
  }

  // ordered matrix: first row is the labels, then one array per data row.
  // Both CSV export (Papa.unparse) and TSV copy consume this; Papa stays at the
  // edge and only this method knows the column order.
  toMatrix() {
    const header = this.columns.map((c) => c.label);
    const n = this.columns.length;
    const body = this.rows.map((r) => {
      const out = new Array(n);
      for (let i = 0; i < n; i++) out[i] = r[i] ?? "";
      return out;
    });
    return [header, ...body];
  }
}
