import { ArrowUp, ArrowDown, ArrowRight, X, Folder, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function Modal({ title, close, children, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close} className={"dialog " + (wide ? "wide" : "")}>
      <div className="spread">
        <h2>{title}</h2>
        <button className="bare" aria-label="關閉" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Panel({ title, mobile, children, close, action }) {
  const content = (
    <aside className="drawer" aria-label={title}>
      <div className="title spread">
        <h2>{title}</h2>
        <button className="bare" aria-label="關閉面板" onClick={close}>
          <X />
        </button>
      </div>
      <div className="body stack">{children}</div>
      <div className="actions">
        {action || (
          <button className="primary full" onClick={close}>
            完成
          </button>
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

const types = [
  ["left", "左合併", "保留主檔所有列，未配對的欄位留空。"],
  ["inner", "內部合併", "只保留所有檔案都能配對的列。"],
  ["outer", "全外合併", "也列出副檔未配對的有效鍵。"],
];
function Venn({ type }) {
  return (
    <svg viewBox="0 0 60 36" aria-hidden="true" stroke="#155748" strokeWidth="1.6" fill="none">
      <circle cx="21" cy="18" r="15" fill={type === "inner" ? "none" : "#81c7a1"} />
      <circle cx="39" cy="18" r="15" fill={type === "outer" ? "#81c7a1" : "none"} />
      {type === "inner" && <path fill="#81c7a1" d="M30 6a15 15 0 0 1 0 24 15 15 0 0 1 0-24" />}
    </svg>
  );
}
function Meter({ percent }) {
  return (
    <div className="track">
      <i style={{ width: percent + "%" }} />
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
        <select value={baseFile.id} onChange={(e) => setBaseFileId(e.target.value)}>
          {files.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <hr />
      <h3>如何保留資料列？</h3>
      <div className="choices">
        {types.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={join.joinType === id}
            className={join.joinType === id ? "active" : ""}
            onClick={() => join.setJoinType(id)}
          >
            <Venn type={id} />
            {label}
          </button>
        ))}
      </div>
      <small>{types.find((t) => t[0] === join.joinType)[2]}</small>
      <hr />
      <div className="spread">
        <h3>比對欄位</h3>
        <small>優先建議同名欄位</small>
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
                  <select
                    value={join.joinConfig[f.id][field]}
                    onChange={(e) => join.changeKey(f.id, field, e.target.value)}
                  >
                    <option value="">選擇比對欄位</option>
                    {source.headers.map((h) => (
                      <option key={h}>{h}</option>
                    ))}
                  </select>
                </label>
              );
            })}
            {count != null && (
              <div className="note">
                <div className="spread">
                  <b>主檔配對成功</b>
                  <strong>
                    {count} / {baseFile.rowCount} 列
                  </strong>
                </div>
                <Meter percent={(100 * count) / (baseFile.rowCount || 1)} />
                {baseFile.rowCount - count} 列未配對
              </div>
            )}
          </div>
        );
      })}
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
  const { outputCols: cols, reorderOutputCols: move, renameOutputCol: rename } = output;
  const hidden = files.flatMap((f) =>
    f.headers
      .filter((h) => !selection.selections[f.id]?.has(h))
      .map((column) => ({ fileId: f.id, fileName: f.name, column, id: f.id + "::" + column })),
  );
  const needle = query.trim().toLowerCase();
  const matches = (c) => [c.fileName, c.column, c.outputName].some((s) => s?.toLowerCase().includes(needle));
  const indices = new Map(cols.map((c, i) => [c.id, i]));
  return (
    <>
      <div className="row wrap">
        <button onClick={() => advanced("selection")}>
          <Folder />
          欄位集合
        </button>
        <button onClick={() => advanced("batch")}>
          <SlidersHorizontal />
          批次編輯
        </button>
      </div>
      <input
        type="search"
        placeholder="搜尋來源或欄位名稱"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="spread">
        <b>
          輸出 {cols.length} / {cols.length + hidden.length} 欄
        </b>
        <button className="text" onClick={() => selection.selectAll(true)}>
          全選
        </button>
        <button className="text" onClick={() => selection.selectAll(false)}>
          清除
        </button>
      </div>
      <small>取消勾選不影響比對。重名欄位可在這裡改名。</small>
      <div>
        {[...cols, ...hidden].filter(matches).map((c) => {
          const i = indices.get(c.id);
          return (
            <div className="fields row" key={c.id}>
              <input
                type="checkbox"
                aria-label={"選取 " + c.column}
                checked={i !== undefined}
                onChange={() => selection.toggleColumn(c.fileId, c.column)}
              />
              <div className="grow">
                <div className="clip muted mini">
                  {c.fileName} · {c.column}
                </div>
                {i !== undefined && (
                  <input
                    type="text"
                    aria-label={"輸出欄名 " + c.column}
                    value={c.outputName}
                    onChange={(e) => rename(c.id, e.target.value)}
                  />
                )}
              </div>
              {i !== undefined && (
                <>
                  <button disabled={!i} aria-label="上移" onClick={() => move(c.id, cols[i - 1].id)}>
                    <ArrowUp />
                  </button>
                  <button
                    disabled={i === cols.length - 1}
                    aria-label="下移"
                    onClick={() => move(c.id, cols[i + 1].id)}
                  >
                    <ArrowDown />
                  </button>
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
        <button onClick={details}>
          {approved ? "詳細報告與複製 TSV" : "先確認比對設定"} <ArrowRight />
        </button>
      )}
      <h3>各欄位缺漏</h3>
      {report.colStats.map((s, i) => (
        <div key={s.id}>
          <div className="spread">
            <button className="text clip" onClick={() => inspect(i)}>
              {s.outputName}
            </button>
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
