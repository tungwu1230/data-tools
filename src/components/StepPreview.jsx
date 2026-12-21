import { ChartNoAxesColumn } from "lucide-react";
import { useVirtualScroll } from "../hooks/useVirtualScroll.js";
import { Button } from "./ui/index.js";

// For both raw and merged previews, past this many
// columns only the ones in view (plus a few either side) are mounted, so a
// 300-column merge renders ~10 cells per row instead of 300.
const COLUMN_VIRTUALIZE_THRESHOLD = 60;
const COL_WIDTH = 160;
const COLUMN_OVERSCAN = 4;

export default function StepPreview({ merged, mergePending, inspect }) {
  const columns = merged ? merged.columns : [];
  const virtual = columns.length > COLUMN_VIRTUALIZE_THRESHOLD;
  // Runs before the early returns below (Rules of Hooks); count is 0 when
  // there is nothing to window.
  const {
    containerRef,
    onScroll,
    start: colStart,
    end: colEnd,
  } = useVirtualScroll({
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
    virtual && n > 0 ? (
      <Tag
        key={key}
        className="final-col-spacer"
        style={{ width: n * COL_WIDTH, maxWidth: "none", padding: 0 }}
        aria-hidden="true"
      />
    ) : null;
  const leftSpacer = (Tag) => spacer(Tag, colStart, "spacer-left");
  const rightSpacer = (Tag) => spacer(Tag, columns.length - colEnd, "spacer-right");
  return (
    <div className="grid" ref={containerRef} onScroll={virtual ? onScroll : undefined}>
      <table style={virtual ? { tableLayout: "fixed", width: columns.length * COL_WIDTH + 58 } : undefined}>
        <thead>
          <tr>
            <td style={{ width: 58 }} aria-label="列號">
              #
            </td>
            {leftSpacer("th")}
            {visibleColumns.map(({ id, label }, i) => (
              <th key={id} style={cellStyle}>
                <Button onClick={() => inspect(i + colStart)} title={"查看 " + label + " 分布"}>
                  <span className="clip">{label}</span>
                  <ChartNoAxesColumn />
                </Button>
              </th>
            ))}
            {rightSpacer("th")}
          </tr>
        </thead>
        <tbody>
          {merged.previewRows.map((r, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              {leftSpacer("td")}
              {visibleColumns.map(({ id }) => (
                <td key={id} style={cellStyle}>
                  {Object.hasOwn(r, id) && r[id] !== "" ? r[id] : <span className="muted">—</span>}
                </td>
              ))}
              {rightSpacer("td")}
            </tr>
          ))}
        </tbody>
      </table>
      {merged.total === 0 && <p className="empty">目前沒有資料列，請檢查來源及比對設定。</p>}
    </div>
  );
}
