import { Download, AlertTriangle, BarChart2 } from "lucide-react";
import { useVirtualScroll } from "../hooks/useVirtualScroll.js";

// Same windowing as the Step 1 sheet (StepFiles.jsx): past this many output
// columns only the ones in view (plus a few either side) are mounted, so a
// 300-column merge renders ~10 cells per row instead of 300.
const COLUMN_VIRTUALIZE_THRESHOLD = 60;
const COL_WIDTH = 160;
const COLUMN_OVERSCAN = 4;

export default function StepPreview({ merged, mergePending, exporting, exportCsv, goToStep5 }) {
  const columns = merged ? merged.columns : [];
  const virtual = columns.length > COLUMN_VIRTUALIZE_THRESHOLD;
  // Runs before the early returns below (Rules of Hooks); count is 0 when
  // there is nothing to window.
  const { containerRef, onScroll, start: colStart, end: colEnd } = useVirtualScroll({
    count: virtual ? columns.length : 0,
    itemSize: COL_WIDTH,
    overscan: COLUMN_OVERSCAN,
    axis: "x",
    resetKey: merged ? merged.mergeId : null,
  });

  if (mergePending) return <div className="empty">正在合併資料，請稍候…</div>;
  if (!merged) return <div className="empty">尚未計算合併結果。</div>;

  const visibleColumns = virtual ? columns.slice(colStart, colEnd) : columns;
  const cellStyle = virtual ? { width: COL_WIDTH, minWidth: COL_WIDTH, maxWidth: COL_WIDTH } : undefined;
  // Spacer cells stand in for the unmounted column ranges so the scrollbar
  // keeps its real proportions.
  const spacer = (Tag, n, key) =>
    virtual && n > 0 ? <Tag key={key} className="final-col-spacer" style={{ width: n * COL_WIDTH }} aria-hidden="true" /> : null;
  const leftSpacer = (Tag) => spacer(Tag, colStart, "spacer-left");
  const rightSpacer = (Tag) => spacer(Tag, columns.length - colEnd, "spacer-right");
  return (
    <div>
      <div className="stat-strip">
        <div className="stat"><div className="n">{merged.total.toLocaleString()}</div><div className="l">輸出列數</div></div>
        <div className="stat"><div className="n">{merged.columns.length}</div><div className="l">輸出欄數</div></div>
      </div>

      {merged.warnings.length > 0 && (
        <div className="warn">
          {merged.warnings.map((w, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <AlertTriangle size={14} color="var(--amber)" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      <div className="final-preview-wrap" ref={containerRef} onScroll={virtual ? onScroll : undefined}>
        <table
          className={`final-preview ${virtual ? "is-virtual" : ""}`}
          style={virtual ? { tableLayout: "fixed", width: columns.length * COL_WIDTH } : undefined}
        >
          <thead>
            <tr>
              {leftSpacer("th")}
              {visibleColumns.map((c) => (
                <th key={c.id} style={cellStyle} title={virtual ? c.label : undefined}>{c.label}</th>
              ))}
              {rightSpacer("th")}
            </tr>
          </thead>
          <tbody>
            {merged.previewRows.map((r, i) => (
              <tr key={i}>
                {leftSpacer("td")}
                {visibleColumns.map((c) => (
                  <td key={c.id} style={cellStyle}>{String(r[c.id] ?? "")}</td>
                ))}
                {rightSpacer("td")}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {merged.total > merged.previewRows.length && (
        <div style={{ fontSize: 11.5, color: "var(--text-faint)", margin: "8px 0" }}>
          僅預覽前 {merged.previewRows.length} 列，匯出檔案會包含全部 {merged.total.toLocaleString()} 列。
        </div>
      )}

      <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 10 }}>
        <button
          className="btn primary"
          style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          onClick={exportCsv}
          disabled={exporting || merged.total === 0}
        >
          <Download size={15} />
          <span>{exporting ? "匯出中…" : "匯出 CSV"}</span>
        </button>

        {goToStep5 && (
          <button
            className="btn ghost"
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            onClick={goToStep5}
          >
            <BarChart2 size={15} color="var(--accent)" />
            <span>查看資料品質與統計報告</span>
          </button>
        )}
      </div>
    </div>
  );
}
