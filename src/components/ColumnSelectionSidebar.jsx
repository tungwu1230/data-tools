import { memo, useId } from "react";
import { keepFocus } from "../utils/keepFocus.js";
import { highlightMatch } from "../utils/highlightMatch.jsx";
import { useResizableSidebar } from "../hooks/useResizableSidebar.js";
import { useVirtualScroll } from "../hooks/useVirtualScroll.js";
import {
  CheckSquare,
  Square,
  BookmarkPlus,
  Search,
  FileSpreadsheet
} from "lucide-react";
import { Button, Checkbox, Input, Select } from "./ui/index.js";

// slot height (item + gap) for the virtualized checkbox list below — keep in
// sync with the `.col-item.virtual-row` CSS (32px item + 4px margin-bottom)
const ROW_HEIGHT = 36;
const OVERSCAN = 8;

function ColumnSelectionSidebar(props) {
  const {
    files,
    activeFileId,
    setActiveFileId,
    selections,
    setColumns,
    linkedColumns,
    visibleHeaders,
    filterMode,
    updateFilter,
    clearFilter,
    selectAllVisible,
    clearVisible,
    collections,
    openCreateFromFile,
  } = props;

  const uid = useId();
  const { width, isResizing, startResizing } = useResizableSidebar({
    initialWidth: 280,
    minWidth: 220,
    maxWidth: 600,
    direction: "right",
    storageKey: "wb_right_sidebar_width"
  });

  if (!files || files.length === 0) {
    return null;
  }

  const activeFile = files.find((f) => f.id === activeFileId) || files[0];
  const activeSel = activeFile ? (selections[activeFile.id] || new Set()) : new Set();
  const activeVis = activeFile ? visibleHeaders(activeFile) : [];
  const fm = activeFile ? (filterMode[activeFile.id] || { mode: "text", text: "" }) : { mode: "text", text: "" };
  const appliedCollection = fm.mode === "collection" ? collections.find((c) => c.id === fm.collectionId) : null;

  const { containerRef: colListRef, onScroll: onColListScroll, start, end, totalSize, offset } = useVirtualScroll({
    count: activeVis.length,
    itemSize: ROW_HEIGHT,
    overscan: OVERSCAN,
    resetKey: `${activeFile ? activeFile.id : ""}|${fm.mode}|${fm.mode === "collection" ? fm.collectionId : fm.text}`,
  });
  const visibleRows = activeVis.slice(start, end);

  return (
    <div className="wb-sidebar-right" style={{ width: `${width}px` }}>
      {/* Resizable handle on the left edge of right sidebar */}
      <div
        className={`resize-handle left-edge ${isResizing ? "is-resizing" : ""}`}
        onMouseDown={startResizing}
        title="拖曳調整右側面板寬度"
      />

      <div className="sidebar-head">
        <h4>欄位選取與管理</h4>
        <span className="collection-count">
          已選 {activeSel.size} / {activeFile ? activeFile.headers.length : 0}
        </span>
      </div>

      {files.length > 1 && (
        <div className="sidebar-field">
          <label className="sidebar-label" htmlFor={uid + "file"}>當前選取檔案</label>
          <div className="input-with-icon">
            <Select id={uid + "file"} value={activeFile.id} onChange={(e) => setActiveFileId(e.target.value)}>
              {files.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} (已選 {(selections[f.id] || new Set()).size}/{f.headers.length})
                </option>
              ))}
            </Select>
            <FileSpreadsheet size={13} className="input-icon icon-accent" />
          </div>
        </div>
      )}

      <div className="sidebar-controls">
        <div className="input-with-icon">
          <Search size={13} className="input-icon icon-faint" />
          <Input
            className="search-input"
            id={uid + "search"}
            aria-label="搜尋欄位，或輸入 $集合名稱$"
            placeholder="搜尋欄位，或 $集合名稱$"
            value={fm.text || ""}
            onChange={(e) => updateFilter(activeFile.id, e.target.value)}
          />
        </div>

        {appliedCollection && (
          <div className="applied-set">
            <span>套用集合「{appliedCollection.name}」</span>
            <button
              type="button"
              onClick={() => keepFocus(() => clearFilter(activeFile.id), uid + "search")}
            >
              清除
            </button>
          </div>
        )}

        <div className="button-row">
          <Button variant="ghost" size="sm" className="grow" onClick={() => selectAllVisible(activeFile)}>
            <CheckSquare size={11} />
            <span>全選目前</span>
          </Button>
          <Button variant="ghost" size="sm" className="grow" onClick={() => clearVisible(activeFile)}>
            <Square size={11} />
            <span>取消顯示</span>
          </Button>
        </div>

        <Button variant="primary" size="sm" full onClick={() => openCreateFromFile(activeFile, activeSel)}>
          <BookmarkPlus size={12} />
          <span>將勾選欄位存成集合</span>
        </Button>
      </div>

      <div className="sidebar-head list-head">
        <h4>欄位清單 ({activeVis.length})</h4>
      </div>

      <div ref={colListRef} onScroll={onColListScroll} className="col-list-viewport">
        {activeVis.length === 0 && <div className="empty-mini">沒有符合條件的欄位。</div>}
        {activeVis.length > 0 && (
          <div style={{ position: "relative", height: totalSize }}>
            <div style={{ position: "absolute", top: offset, left: 0, right: 0 }}>
              {visibleRows.map((h) => {
                const isChecked = activeSel.has(h);
                const linked = linkedColumns(activeFile.id, h);
                return (
                  <label className={`col-item virtual-row ${isChecked ? "checked" : ""}`} key={h}>
                    <div className="col-item-main">
                      <Checkbox checked={isChecked} onChange={() => setColumns(linked, !isChecked)} />
                      <span className="clip">{highlightMatch(h, fm)}</span>
                    </div>
                    <span className="col-item-badge">{linked.length > 1 && "比對鍵 · "}{isChecked ? "已選" : "未選"}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(ColumnSelectionSidebar);
