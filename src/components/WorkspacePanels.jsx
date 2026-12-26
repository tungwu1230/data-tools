import { ArrowUp, ArrowDown, ArrowRight, X, Folder, SlidersHorizontal } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { keepFocus } from "../utils/keepFocus.js";
import { Button, Checkbox, Input, Select } from "./ui/index.js";

export function Modal({ title, close, children, wide = false }) {
  const ref = useRef(null);
  // layout effect: close() only gives focus back while the dialog is still in the page
  useLayoutEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      // React also passes on the cancel of a dialog opened inside this one
      onCancel={(e) => e.target === e.currentTarget && close()}
      className={"dialog " + (wide ? "wide" : "")}
    >
      <div className="spread">
        <h2>{title}</h2>
        <Button variant="bare" aria-label="關閉" onClick={close}>
          <X />
        </Button>
      </div>
      {children}
    </dialog>
  );
}
export function Panel({ title, mobile, children, close, action }) {
  const panel = useRef(null);
  // The panel comes after the whole table, so go straight to it when it opens
  // and back to the button that opened it afterwards. On phones Modal does this.
  useLayoutEffect(() => {
    if (mobile) return;
    const aside = panel.current;
    const opener = document.activeElement;
    aside.querySelector("h2").focus({ preventScroll: true });
    return () => {
      if (aside.contains(document.activeElement)) opener?.focus({ preventScroll: true });
    };
  }, [mobile]);
  const content = (
    <aside className="drawer" aria-label={title} ref={panel}>
      <div className="title spread">
        <h2 tabIndex={-1}>{title}</h2>
        <Button variant="bare" aria-label="關閉面板" onClick={close}>
          <X />
        </Button>
      </div>
      <div className="body stack">{children}</div>
      <div className="actions">
        {action || (
          <Button variant="primary" full onClick={close}>
            完成
          </Button>
        )}
      </div>
    </aside>
  );
  return mobile ? (
    <Modal title={title} close={close}>
      {content}
    </Modal>
  ) : (
    content
  );
}

export const joinTypes = [
  ["left", "左合併", "保留主檔所有列，未配對的欄位留空。"],
  ["inner", "內部合併", "只保留所有檔案都能配對的列。"],
  ["outer", "全外合併", "也列出副檔未配對的有效鍵。"],
];
export function Venn({ type }) {
  return (
    <svg className="venn" viewBox="0 0 60 36" aria-hidden="true" strokeWidth="1.6">
      <circle className={type === "inner" ? undefined : "on"} cx="21" cy="18" r="15" />
      <circle className={type === "outer" ? "on" : undefined} cx="39" cy="18" r="15" />
      {type === "inner" && <path className="on" d="M30 6a15 15 0 0 1 0 24 15 15 0 0 1 0-24" />}
    </svg>
  );
}
export function Meter({ percent }) {
  return (
    <div className="track">
      <i style={{ width: percent + "%" }} />
    </div>
  );
}
// Rows of the main file that found a match in `file`; null while unknown.
export function matchState(count, rowCount) {
  if (count == null || !rowCount) return null;
  return count === 0 ? "none" : count / rowCount < 0.5 ? "low" : "ok";
}
export function MatchNote({ count, rowCount, name }) {
  const state = matchState(count, rowCount);
  if (count == null) return null;
  return (
    <div className={"note" + (state === "none" || state === "low" ? " warn" : "")}>
      {name && <div className="break">{name}</div>}
      <div className="spread">
        <b>{state === "none" ? "沒有任何一列配對成功" : "主檔配對成功"}</b>
        <strong>
          {count} / {rowCount} 列
        </strong>
      </div>
      <Meter percent={(100 * count) / (rowCount || 1)} />
      {state === "none"
        ? "請換一組比對欄位，或檢查兩邊的空白、大小寫與格式是否一致。"
        : rowCount - count + " 列未配對"}
    </div>
  );
}
export function JoinPanel({ csv, join, merged }) {
  const { files, baseFile, others, setBaseFileId } = csv;
  if (!baseFile || !others.length)
    return <p>只需整理或探索一份資料時，可直接使用其他工具。合併需要再加入一份 CSV。</p>;
  return (
    <>
      <label>
        <b>主檔案</b>
        <Select
          value={baseFile.id}
          onChange={(e) => setBaseFileId(e.target.value)}
          options={files.map((f) => ({ value: f.id, label: f.name }))}
        />
      </label>
      <hr />
      <h3>如何保留資料列？</h3>
      <div className="choices" role="group" aria-label="如何保留資料列">
        {joinTypes.map(([id, label]) => (
          <Button
            key={id}
            aria-pressed={join.joinType === id}
            className={join.joinType === id ? "active" : ""}
            onClick={() => join.setJoinType(id)}
          >
            <Venn type={id} />
            {label}
          </Button>
        ))}
      </div>
      <small>{joinTypes.find((t) => t[0] === join.joinType)[2]}</small>
      <hr />
      <div className="spread">
        <h3>比對欄位</h3>
        <small>依名稱與內容推薦</small>
      </div>
      {others.map((f) => {
        const count = merged?.matchCounts[f.id];
        return (
          <div className="stack pair" key={f.id}>
            {[baseFile, f].map((source, i) => {
              const field = i ? "theirKey" : "baseKey";
              return (
                <label key={source.id}>
                  <small>
                    {i ? "副檔" : "主檔"} · {source.name}
                  </small>
                  <Select
                    value={join.joinConfig[f.id][field]}
                    onChange={(e) => join.changeKey(f.id, field, e.target.value)}
                    placeholder="選擇比對欄位"
                    options={source.headers}
                  />
                </label>
              );
            })}
            {!join.suggesting && !join.joinConfig[f.id].baseKey && !join.joinConfig[f.id].theirKey && (
              <div className="note warn">找不到內容相符的欄位，請自行選擇兩邊的比對欄位。</div>
            )}
            <MatchNote count={count} rowCount={baseFile.rowCount} />
          </div>
        );
      })}
      <div>
        <label className="row">
          <Checkbox checked={join.combineKeys} onChange={(e) => join.setCombineKeys(e.target.checked)} />
          <b>比對欄位只輸出一欄</b>
        </label>
        <small>以主檔的值為準，只出現在副檔的列改用副檔的值。取消勾選會各自輸出一欄。</small>
      </div>
      <small>空白鍵不參與配對。副檔鍵重複時只採用第一筆。</small>
      {merged?.warnings.map((w, i) => (
        <div className="note warn" key={i}>
          {w}
        </div>
      ))}
    </>
  );
}

export function ColumnsPanel({ files, selection, output, advanced }) {
  const [query, setQuery] = useState("");
  const [moved, setMoved] = useState("");
  const uid = useId();
  const { outputCols: cols, keys, reorderOutputCols: move, renameOutputCol: rename } = output;
  const indices = new Map(cols.map((c, i) => [c.id, i]));
  const hidden = files.flatMap((f) =>
    f.headers
      .map((column) => ({ fileId: f.id, fileName: f.name, column, id: f.id + "::" + column }))
      .filter((c) => !indices.has(c.id) && !keys.folded.has(c.id))
      .map((c) => ({ ...c, foldedKeys: keys.groups.get(c.id) })),
  );
  const needle = query.trim().toLowerCase();
  const matches = (c) =>
    [c.outputName, ...[c, ...(c.foldedKeys || [])].flatMap((k) => [k.fileName, k.column])].some((s) =>
      s?.toLowerCase().includes(needle),
    );
  const rows = [...cols, ...hidden].filter(matches);
  // while searching, both buttons only touch the rows on screen
  const scope = needle ? `這 ${rows.length} 欄` : "";
  const setAll = (checked) =>
    selection.setGroups(
      rows.map((c) => output.linkedColumns(c.fileId, c.column)),
      checked,
    );
  const undo = selection.bulkUndo;
  const shift = (c, i, by) => {
    if (!cols[i + by]) return;
    move(c.id, cols[i + by].id);
    setMoved(`${c.outputName || c.column} 移到第 ${i + by + 1} 欄`);
  };
  return (
    <>
      <div className="row wrap">
        <Button onClick={() => advanced("selection")}>
          <Folder />
          欄位集合
        </Button>
        <Button onClick={() => advanced("batch")}>
          <SlidersHorizontal />
          批次編輯
        </Button>
      </div>
      <Input
        type="search"
        id={uid + "search"}
        aria-label="搜尋來源或欄位名稱"
        placeholder="搜尋來源或欄位名稱"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="spread wrap">
        <b>
          輸出 {cols.length} / {cols.length + hidden.length} 欄
        </b>
        <div className="row">
          <Button variant="text" disabled={!rows.length} onClick={() => setAll(true)}>
            全選{scope}
          </Button>
          <Button variant="text" disabled={!rows.length} onClick={() => setAll(false)}>
            清除{scope}
          </Button>
        </div>
      </div>
      {undo && (
        <div className="note spread" role="status">
          已{undo.checked ? "勾選" : "取消勾選"} {undo.count} 欄
          <Button variant="text" onClick={() => keepFocus(undo.run, uid + "search")}>
            復原
          </Button>
        </div>
      )}
      <small>取消勾選不影響比對。重名欄位可在這裡改名。</small>
      <div className="sr-only" role="status">
        {moved}
      </div>
      <div>
        {rows.map((c, n) => {
          const i = indices.get(c.id);
          const name = c.outputName || c.column;
          return (
            <div className="fields row" key={c.id}>
              <Checkbox
                id={uid + n}
                checked={i !== undefined}
                onChange={() =>
                  selection.setColumns(output.linkedColumns(c.fileId, c.column), i === undefined)
                }
              />
              <div className="grow">
                <label htmlFor={uid + n}>
                  <div className="clip muted mini">
                    {c.fileName} · {c.column}
                  </div>
                  {c.foldedKeys?.map((k) => (
                    <div className="clip muted mini" key={k.fileId}>
                      ＋ {k.fileName} · {k.column}
                    </div>
                  ))}
                </label>
                {i !== undefined && (
                  <Input
                    aria-label={"輸出欄名 " + c.column}
                    value={c.outputName}
                    onChange={(e) => rename(c.id, e.target.value)}
                  />
                )}
              </div>
              {i !== undefined && (
                <>
                  {/* aria-disabled, not disabled: a disabled button would lose focus at either end */}
                  <Button aria-disabled={!i} aria-label={"上移 " + name} onClick={() => shift(c, i, -1)}>
                    <ArrowUp />
                  </Button>
                  <Button
                    aria-disabled={i === cols.length - 1}
                    aria-label={"下移 " + name}
                    onClick={() => shift(c, i, 1)}
                  >
                    <ArrowDown />
                  </Button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

export function QualityPanel({ report, source, inspect, details, approved, error }) {
  if (error) return <p role="alert">無法計算資料品質。請關閉面板再試一次。</p>;
  if (!report) return <p>正在準備統計資料…</p>;
  return (
    <>
      <h3 className="break">{source?.name || "輸出結果"}</h3>
      <div className="note">
        <small>資料完整度</small>
        <b className="stat">{report.overallCompleteness}%</b>
        <Meter percent={report.overallCompleteness} />
        {report.totalCells - report.totalFilledCells} 個空白儲存格 · {report.totalRows} 列
      </div>
      {!source && (
        <Button onClick={details}>
          {approved ? "詳細報告與複製 TSV" : "先確認比對設定"} <ArrowRight />
        </Button>
      )}
      <h3>各欄位缺漏</h3>
      {report.colStats.map((s, i) => (
        <div key={s.id}>
          <div className="spread">
            <Button variant="text" className="clip" onClick={() => inspect(i)}>
              {s.outputName}
            </Button>
            <small>{s.emptyCount} 筆缺漏</small>
          </div>
          <Meter percent={s.completenessPct} />
          <small>
            {s.uniqueCount} 個不重複值 · {s.fileName}
          </small>
        </div>
      ))}
    </>
  );
}
