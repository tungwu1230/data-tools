import { useEffect, useRef } from "react";
import StepPreview from "./StepPreview.jsx";
import { Button } from "./ui/index.js";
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
  const garbled = (source ? [source] : files).filter((f) => f.garbled);
  return (
    <section className="sheet">
      <div className="tabs" ref={tabs} role="group" aria-label="要檢視的資料">
        {[null, ...files].map((f) => (
          <Button
            key={f?.id || "result"}
            aria-pressed={source === f}
            onClick={() => setSource(f)}
            className={"tab " + (source === f ? "active" : "")}
          >
            {f ? <FileText /> : <Table2 />}
            <span className="clip">{f?.name || "輸出結果"}</span>
          </Button>
        ))}
        <Button variant="bare" aria-label="加入檔案" onClick={pick}>
          <Plus />
        </Button>
      </div>
      <div className="spread summary">
        <div className="grow">
          <div className="row">
            <h2 className="clip">{source?.name || (files.length > 1 ? "合併預覽" : "輸出預覽")}</h2>
            {sample && <span className="tag">範例資料</span>}
            {source?.encoding === "Big5" && <span className="tag">Big5</span>}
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
          <Button variant="text" onClick={() => choose("join")}>
            確認比對鍵 →
          </Button>
        ) : (
          <Button variant="text" onClick={() => choose("quality")}>
            <CircleCheck />
            檢查品質
          </Button>
        )}
        {source && (
          <Button variant="bare" aria-label="移除此檔案" onClick={remove}>
            <Trash2 />
          </Button>
        )}
      </div>
      {garbled.length > 0 && (
        <div className="warnings" role="alert">
          「{garbled.map((f) => f.name).join("」、「")}」有部分文字無法辨識。請另存成 UTF-8 的 CSV 再匯入。
        </div>
      )}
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
        <Button variant="text" className="mini" onClick={pick}>
          <Plus />
          加入 CSV
        </Button>
      </div>
    </section>
  );
}
