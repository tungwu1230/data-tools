import { useId, useState } from "react";
import ConfirmModal from "./ConfirmModal.jsx";
import { useResizableSidebar } from "../hooks/useResizableSidebar.js";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { keepFocus } from "../utils/keepFocus.js";
import { Button, Checkbox, Input, Select } from "./ui/index.js";

export default function CollectionsSidebar(props) {
  const {
    collections, collectionsLoaded, deleteCollection, files,
    sidebarMode, createMode, setCreateMode, createName, setCreateName,
    manualText, setManualText, fromDataFileId, setFromDataFileId, changeFromDataFile,
    fromDataChecked, toggleFromDataChecked, fromDataFilterText, setFromDataFilterText,
    editingId, openCreateBlank, openEditCollection, cancelCreate, saveCollection,
  } = props;

  // Switching between list and form removes the button that was pressed.
  const uid = useId();
  const toForm = (open) => keepFocus(open, uid + "name");
  const toList = (leave) => keepFocus(leave, uid + "title");

  const { width, isResizing, startResizing } = useResizableSidebar({
    initialWidth: 264,
    minWidth: 200,
    maxWidth: 500,
    direction: "left",
    storageKey: "wb_left_sidebar_width"
  });

  const [collectionToDelete, setCollectionToDelete] = useState(null);

  const handleConfirmDelete = () =>
    toList(() => {
      deleteCollection(collectionToDelete.id);
      if (editingId === collectionToDelete.id) {
        cancelCreate();
      }
      setCollectionToDelete(null);
    });

  const fromDataFile = files.find((f) => f.id === fromDataFileId) || null;
  const fromDataVisible = fromDataFile
    ? (fromDataFilterText.trim()
        ? fromDataFile.headers.filter((h) => h.toLowerCase().startsWith(fromDataFilterText.trim().toLowerCase()))
        : fromDataFile.headers)
    : [];

  return (
    <div className="wb-sidebar" style={{ width: `${width}px` }}>
      <div
        className={`resize-handle right-edge ${isResizing ? "is-resizing" : ""}`}
        onMouseDown={startResizing}
        title="拖曳調整左側面板寬度"
      />
      {collectionToDelete && (
        <ConfirmModal
          title="確定要刪除此集合？"
          message={`刪除集合「${collectionToDelete.name}」後將無法恢復。`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setCollectionToDelete(null)}
        />
      )}

      <div className="sidebar-head">
        <h4 id={uid + "title"} tabIndex={-1}>欄位集合</h4>
        {sidebarMode === "list" && (
          <Button variant="primary" size="sm" onClick={() => toForm(() => openCreateBlank("manual"))}>
            <Plus size={13} />
            <span>新增集合</span>
          </Button>
        )}
      </div>

      {sidebarMode === "list" && (
        <div className="collection-list">
          {collectionsLoaded && collections.length === 0 && (
            <div className="empty-mini">還沒有集合。集合是全域的——手動輸入固定的欄位名稱，或從某份資料勾選建立，之後任何資料都能用它來比對欄位。</div>
          )}
          {collections.map((c) => (
            <div className="collection-row" key={c.id}>
              <div className="collection-row-main">
                <span className="collection-name">{c.name}</span>
                <span className="collection-count">{c.columns.length} 欄</span>
              </div>
              <div className="collection-row-cols">{c.columns.slice(0, 8).join(", ")}{c.columns.length > 8 ? "…" : ""}</div>
              <div className="collection-row-actions">
                <Button variant="ghost" size="sm" aria-label={"編輯 " + c.name} onClick={() => toForm(() => openEditCollection(c))}>
                  <Edit2 size={11} />
                  <span>編輯</span>
                </Button>
                <Button variant="ghost" size="sm" aria-label={"刪除 " + c.name} onClick={() => setCollectionToDelete(c)}>
                  <Trash2 size={11} />
                  <span>刪除</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {sidebarMode === "create" && (
        <div className="collection-create">
          <div className="edit-form-title">{editingId ? "編輯集合" : "新增集合"}</div>
          <div className="mode-toggle" role="group" aria-label="建立方式">
            <Button aria-pressed={createMode === "manual"} className={createMode === "manual" ? "active" : ""} onClick={() => setCreateMode("manual")}>手動輸入</Button>
            <Button
              aria-pressed={createMode === "fromData"}
              className={createMode === "fromData" ? "active" : ""}
              onClick={() => { setCreateMode("fromData"); if (!fromDataFileId && files.length > 0) setFromDataFileId(files[0].id); }}
            >
              從資料勾選
            </Button>
          </div>

          <Input id={uid + "name"} aria-label="集合名稱" placeholder="集合名稱" value={createName} onChange={(e) => setCreateName(e.target.value)} />

          {createMode === "manual" ? (
            <>
              <textarea
                aria-label="欄位名稱"
                aria-describedby={uid + "hint"}
                placeholder={"輸入欄位名稱，用逗號或換行分隔\n例如：as66, user_id, created_at"}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
              />
              <p className="hint" id={uid + "hint"}>會直接存成這幾個確切的欄位名稱，之後套用到任何資料時，只比對完全相同的名稱。</p>
            </>
          ) : (
            files.length === 0 ? (
              <div className="empty-mini">請先上傳至少一份 CSV 才能從資料勾選。</div>
            ) : (
              <>
                <Select aria-label="來源檔案" value={fromDataFileId || ""} onChange={(e) => changeFromDataFile(e.target.value)}>
                  {files.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </Select>
                <Input aria-label="搜尋欄位開頭" placeholder="搜尋欄位開頭…" value={fromDataFilterText} onChange={(e) => setFromDataFilterText(e.target.value)} />
                <div className="col-list small">
                  {fromDataVisible.length === 0 && <div className="no-match">沒有符合的欄位。</div>}
                  {fromDataVisible.map((h) => (
                    <label className={`col-item ${fromDataChecked.has(h) ? "checked" : ""}`} key={h}>
                      <Checkbox checked={fromDataChecked.has(h)} onChange={() => toggleFromDataChecked(h)} />
                      {h}
                    </label>
                  ))}
                </div>
              </>
            )
          )}

          <div className="create-actions">
            {editingId && (
              <Button
                variant="danger"
                size="sm"
                className="edit-delete"
                onClick={() => {
                  const target = collections.find((x) => x.id === editingId) || { id: editingId, name: createName || "此集合" };
                  setCollectionToDelete(target);
                }}
              >
                <Trash2 size={11} />
                <span>刪除這個集合</span>
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => toList(cancelCreate)}>取消</Button>
            <Button variant="primary" size="sm" onClick={() => toList(saveCollection)}>{editingId ? "儲存變更" : "儲存集合"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
