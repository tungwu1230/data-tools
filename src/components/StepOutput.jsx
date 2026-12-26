import { useState, useCallback, useId, memo } from "react";
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, RotateCcw, Filter, Bookmark, Search, X } from "lucide-react";
import { useVirtualScroll } from "../hooks/useVirtualScroll.js";
import { keepFocus } from "../utils/keepFocus.js";
import { Button, Checkbox, Input, Select } from "./ui/index.js";

// row slot height for the virtualized table body below — keep in sync with
// `.out-table td` padding (7px top/bottom + ~28px tallest content + border)
const ROW_HEIGHT = 43;
const ROW_OVERSCAN = 8;

const SortableRow = memo(function SortableRow({ oc, isSelected, onToggleSelect, onRename, onResetName }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: oc.id });
  const checkId = useId();

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 2 : 1,
  };

  return (
    <tr ref={setNodeRef} style={style} className={isDragging ? "is-dragging" : ""}>
      <td className="center">
        <Checkbox id={checkId} checked={isSelected} onChange={() => onToggleSelect(oc.id)} />
      </td>
      <td className="center">
        <button
          className="drag-handle-btn"
          title="按住拖拉以調整欄位順序"
          {...attributes}
          aria-label={"調整 " + (oc.outputName || oc.column) + " 的順序"}
          aria-roledescription="可排序欄位"
          {...listeners}
          type="button"
        >
          <GripVertical size={14} />
        </button>
      </td>
      <td className="out-src-file">
        <label htmlFor={checkId}>{oc.fileName}</label>
      </td>
      <td className="out-src-col">
        <label htmlFor={checkId}>{oc.column}</label>
      </td>
      <td>
        <Input
          className="out-name-input"
          aria-label={"輸出欄名 " + oc.column}
          value={oc.outputName}
          onChange={(e) => onRename(oc.id, e.target.value)}
        />
      </td>
      <td className="center">
        <Button
          variant="ghost"
          size="sm"
          title="還原成原始欄位名稱"
          aria-label={"還原 " + oc.column + " 的名稱"}
          onClick={() => onResetName(oc.id)}
        >
          <RotateCcw size={11} />
          <span>還原</span>
        </Button>
      </td>
    </tr>
  );
});

function StepOutput(props) {
  const {
    files, collections,
    outputCols, selectedOutIds, toggleOutSelect, selectAllOut, clearOutSel,
    selectOutIds, deselectOutIds,
    prefixVal, setPrefixVal, suffixVal, setSuffixVal, applyPrefixSuffix,
    reorderOutputCols, renameOutputCol, resetOutputName, resetSelectedOutputNames,
  } = props;

  const [fileFilter, setFileFilter] = useState("all");
  const [collectionFilter, setCollectionFilter] = useState("all");
  const [searchText, setSearchText] = useState("");
  const [activeId, setActiveId] = useState(null);
  const uid = useId();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const displayCols = outputCols.filter((oc) => {
    const sources = [oc, ...(oc.foldedKeys || [])]; // a combined key comes from several files
    if (fileFilter !== "all" && !sources.some((s) => s.fileId === fileFilter)) return false;
    if (collectionFilter !== "all") {
      const coll = collections?.find((c) => c.id === collectionFilter);
      if (coll && !sources.some((s) => coll.columns.includes(s.column))) return false;
    }
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      const matchCol = sources.some((s) => s.column.toLowerCase().includes(q));
      const matchFile = sources.some((s) => s.fileName.toLowerCase().includes(q));
      const matchOut = oc.outputName.toLowerCase().includes(q);
      if (!matchCol && !matchFile && !matchOut) return false;
    }
    return true;
  });

  const isFiltered = fileFilter !== "all" || collectionFilter !== "all" || searchText.trim() !== "";
  const allDisplayedSelected = displayCols.length > 0 && displayCols.every((oc) => selectedOutIds.has(oc.id));
  const displayedSelectedCount = displayCols.filter((oc) => selectedOutIds.has(oc.id)).length;

  const handleHeaderCheckboxChange = (e) => {
    const ids = displayCols.map((oc) => oc.id);
    if (e.target.checked) {
      selectOutIds(ids);
    } else {
      deselectOutIds(ids);
    }
  };

  const resetFilters = () =>
    keepFocus(() => {
      setFileFilter("all");
      setCollectionFilter("all");
      setSearchText("");
    }, uid + "search");

  const handleDragStart = useCallback((event) => setActiveId(event.active.id), []);

  const handleDragEnd = useCallback((event) => {
    setActiveId(null);
    const { active, over } = event;
    if (over && active.id !== over.id) {
      reorderOutputCols(active.id, over.id);
    }
  }, [reorderOutputCols]);

  const handleDragCancel = useCallback(() => setActiveId(null), []);

  // What screen readers hear while a row is moved with the keyboard.
  const nameOf = (id) => {
    const oc = outputCols.find((c) => c.id === id);
    return oc ? oc.outputName || oc.column : "";
  };
  const placeOf = (id) => `第 ${displayCols.findIndex((oc) => oc.id === id) + 1} 列，共 ${displayCols.length} 列`;
  const accessibility = {
    screenReaderInstructions: {
      draggable: "按空白鍵拿起欄位，用上下方向鍵移動，再按空白鍵放下，按 Esc 取消。",
    },
    announcements: {
      onDragStart: ({ active }) => `拿起 ${nameOf(active.id)}，目前在${placeOf(active.id)}。`,
      onDragOver: ({ active, over }) => over && `${nameOf(active.id)} 移到${placeOf(over.id)}。`,
      onDragEnd: ({ active, over }) => `已放下 ${nameOf(active.id)}${over ? `，在${placeOf(over.id)}` : ""}。`,
      onDragCancel: ({ active }) => `已取消，${nameOf(active.id)} 回到原來的位置。`,
    },
  };

  const activeCol = activeId ? outputCols.find((oc) => oc.id === activeId) : null;

  // Only mounted/visible rows get a useSortable instance — SortableContext
  // still gets the full id list so index/order math stays correct, but
  // `<tbody>` only renders the windowed slice plus two spacer rows sized to
  // account for the unmounted rows above/below. DndContext's built-in
  // autoScroll (scrolls the nearest scrollable ancestor, `.out-table-wrap`)
  // shifts this window as the user drags near the top/bottom edge; the
  // DragOverlay below keeps the dragged row visible even if its own
  // `SortableRow` unmounts mid-drag as the window moves.
  const { containerRef: rowsRef, onScroll: onRowsScroll, start: rowStart, end: rowEnd, offset: topSpacerHeight } = useVirtualScroll({
    count: displayCols.length,
    itemSize: ROW_HEIGHT,
    overscan: ROW_OVERSCAN,
    resetKey: `${fileFilter}|${collectionFilter}|${searchText}`,
  });
  const visibleCols = displayCols.slice(rowStart, rowEnd);
  const bottomSpacerHeight = Math.max(0, displayCols.length - rowEnd) * ROW_HEIGHT;

  return (
    <div>
      <div className="out-toolbar">
        <Button size="sm" onClick={selectAllOut}>全選全部 ({outputCols.length})</Button>
        <Button variant="ghost" size="sm" onClick={clearOutSel}>清除全選</Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={resetSelectedOutputNames}
          disabled={selectedOutIds.size === 0}
          title="將已勾選欄位還原為原始欄位名稱"
        >
          <RotateCcw size={12} />
          <span>還原已勾選欄位名稱</span>
        </Button>
        <div className="divider" />
        <label className="out-toolbar-label" htmlFor={uid + "prefix"}>前綴</label>
        <Input id={uid + "prefix"} value={prefixVal} onChange={(e) => setPrefixVal(e.target.value)} placeholder="例如 a_" />
        <label className="out-toolbar-label" htmlFor={uid + "suffix"}>後綴</label>
        <Input id={uid + "suffix"} value={suffixVal} onChange={(e) => setSuffixVal(e.target.value)} placeholder="例如 _old" />
        <Button variant="primary" size="sm" onClick={applyPrefixSuffix}>套用到已勾選欄位</Button>
        <span className="out-toolbar-count">
          已勾選 {selectedOutIds.size} / {outputCols.length}
        </span>
      </div>

      <div className="out-filter-bar">
        <div className="filter-item">
          <Filter size={13} className="icon-accent" />
          <label htmlFor={uid + "file"}>從來源過濾：</label>
          <Select id={uid + "file"} value={fileFilter} onChange={(e) => setFileFilter(e.target.value)}>
            <option value="all">全部來源檔案 ({files?.length || 0})</option>
            {files?.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </Select>
        </div>

        <div className="filter-item">
          <Bookmark size={13} className="icon-accent" />
          <label htmlFor={uid + "set"}>從集合過濾：</label>
          <Select id={uid + "set"} value={collectionFilter} onChange={(e) => setCollectionFilter(e.target.value)}>
            <option value="all">全部集合 ({collections?.length || 0})</option>
            {collections?.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.columns.length} 欄)</option>
            ))}
          </Select>
        </div>

        <div className="filter-item search-item">
          <Search size={13} className="icon-faint" />
          <Input
            id={uid + "search"}
            aria-label="搜尋來源、原始或輸出欄位"
            placeholder="搜尋來源 / 原始 / 輸出欄位…"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>

        {isFiltered && (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            <X size={12} />
            <span>清除篩選</span>
          </Button>
        )}

        <div className="out-filter-summary">
          <span className="out-toolbar-label">
            顯示結果：共 {displayCols.length} 欄（已勾選 {displayedSelectedCount} 欄）
          </span>
          <span className="grow" />
          <Button size="sm" onClick={() => selectOutIds(displayCols.map((c) => c.id))} disabled={displayCols.length === 0}>
            勾選顯示的欄位
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => deselectOutIds(displayCols.map((c) => c.id))}
            disabled={displayCols.length === 0}
          >
            取消勾選顯示的欄位
          </Button>
        </div>
      </div>

      <DndContext
        sensors={sensors}
        accessibility={accessibility}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="out-table-wrap" ref={rowsRef} onScroll={onRowsScroll}>
          <table className="out-table">
            <thead>
              <tr>
                <th className="center" style={{ width: 32 }}>
                  <Checkbox
                    aria-label="勾選目前顯示的所有欄位"
                    checked={allDisplayedSelected}
                    onChange={handleHeaderCheckboxChange}
                    disabled={displayCols.length === 0}
                  />
                </th>
                <th className="center" style={{ width: 50 }}>順序</th>
                <th style={{ width: "24%" }}>來源檔案</th>
                <th style={{ width: "24%" }}>原始欄位</th>
                <th>輸出欄位名稱</th>
                <th className="center" style={{ width: 70 }}>操作</th>
              </tr>
            </thead>
            <SortableContext items={displayCols.map((oc) => oc.id)} strategy={verticalListSortingStrategy}>
              <tbody>
                {topSpacerHeight > 0 && (
                  <tr aria-hidden="true" style={{ height: topSpacerHeight }}>
                    <td colSpan={6} className="spacer-cell" />
                  </tr>
                )}
                {visibleCols.map((oc) => (
                  <SortableRow
                    key={oc.id}
                    oc={oc}
                    isSelected={selectedOutIds.has(oc.id)}
                    onToggleSelect={toggleOutSelect}
                    onRename={renameOutputCol}
                    onResetName={resetOutputName}
                  />
                ))}
                {bottomSpacerHeight > 0 && (
                  <tr aria-hidden="true" style={{ height: bottomSpacerHeight }}>
                    <td colSpan={6} className="spacer-cell" />
                  </tr>
                )}
              </tbody>
            </SortableContext>
          </table>
        </div>
        <DragOverlay>
          {activeCol ? (
            <table className="out-table out-drag-overlay-table">
              <tbody>
                <tr>
                  <td className="center" style={{ width: 32 }}>
                    <Checkbox checked={selectedOutIds.has(activeCol.id)} readOnly />
                  </td>
                  <td className="center" style={{ width: 50 }}>
                    <GripVertical size={14} />
                  </td>
                  <td className="out-src-file" style={{ width: "24%" }}>{activeCol.fileName}</td>
                  <td className="out-src-col" style={{ width: "24%" }}>{activeCol.column}</td>
                  <td>{activeCol.outputName}</td>
                  <td style={{ width: 70 }} />
                </tr>
              </tbody>
            </table>
          ) : null}
        </DragOverlay>
      </DndContext>
      {outputCols.length === 0 && <div className="empty">還沒有選取任何欄位，請在整理欄位面板勾選要輸出的欄位。</div>}
      {outputCols.length > 0 && displayCols.length === 0 && (
        <div className="empty">沒有符合當前篩選條件的欄位。<br /><Button variant="ghost" size="sm" className="empty-action" onClick={resetFilters}>清除篩選條件</Button></div>
      )}
    </div>
  );
}

export default memo(StepOutput);
