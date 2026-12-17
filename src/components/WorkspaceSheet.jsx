import { useEffect, useRef } from "react";
import StepPreview from "./StepPreview.jsx";
import { Table2, FileText, Plus, CircleCheck, Trash2 } from "lucide-react";

export default function WorkspaceSheet({
  files,
  source,
  merged,
  pick,
  setSource,
  sample,
  remove,
  inspect,
  choose,
  confirmed,
  status,
}) {
  const tabs = useRef(null);
  useEffect(() => {
    tabs.current.querySelector(".active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [source]);
  const cols = source ? source.headers.map((h) => ({ id: h, label: h })) : merged?.columns || [];
  const rows = (source || merged)?.previewRows || [];
  const total = source?.rowCount ?? merged?.total;
  return (
    <section className="sheet">
      <div className="tabs" ref={tabs}>
        {[null, ...files].map((f) => (
          <button
            key={f?.id || "result"}
            onClick={() => setSource(f)}
            className={"tab " + (source === f ? "active" : "")}
          >
            {f ? <FileText /> : <Table2 />}
            <span className="clip">{f?.name || "輸出結果"}</span>
          </button>
        ))}
        <button className="bare" aria-label="加入檔案" onClick={pick}>
          <Plus />
        </button>
      </div>
      <div className="spread summary">
        <div className="grow">
          <div className="row">
            <h2 className="clip">{source?.name || (files.length > 1 ? "合併預覽" : "輸出預覽")}</h2>
            {sample && <span className="tag">範例資料</span>}
          </div>
          <small>
            {total != null && (
              <>
                {total.toLocaleString()} 列　·　{cols.length} 欄
              </>
            )}
            {!source && "　·　" + files.length + " 份來源"}
          </small>
        </div>
        {!source && !confirmed ? (
          <button className="text" onClick={() => choose("join")}>
            確認比對鍵 →
          </button>
        ) : (
          <button className="text" onClick={() => choose("quality")}>
            <CircleCheck />
            檢查品質
          </button>
        )}
        {source && (
          <button className="bare" aria-label="移除此檔案" onClick={remove}>
            <Trash2 />
          </button>
        )}
      </div>
      {!source && merged?.warnings.length > 0 && (
        <details className="warnings">
          <summary>
            {merged.warnings.length} 項提醒 · {merged.warnings[0]}
          </summary>
          {merged.warnings.map((s, i) => (
            <p key={i}>{s}</p>
          ))}
        </details>
      )}
      {!source && status ? (
        <div className="empty">{status}</div>
      ) : (
        <StepPreview
          key={source?.id || "output"}
          merged={source ? { columns: cols, previewRows: rows, total } : merged}
          inspect={inspect}
        />
      )}
      <div className="sheetfoot spread">
        <span>{total > rows.length ? "僅顯示前 " + rows.length + " 列" : "點選表頭查看分布"}</span>
        <button className="text mini" onClick={pick}>
          <Plus />
          加入 CSV
        </button>
      </div>
    </section>
  );
}
