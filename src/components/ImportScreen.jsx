import { ArrowRight, Info, Lock, Table2, Upload } from "lucide-react";
import { Brand, Toolbar, tasks } from "./Toolbar.jsx";
import { Button } from "./ui/index.js";

// The workbench before any file is added: pick a tool, then add files.
export default function ImportScreen({ task, choose, pick, upload, trySample, home, help, busy }) {
  const toolbar = <Toolbar active={task} choose={choose} />;
  return (
    <main className="workspace">
      <header>
        <div className="row">
          <Brand home={home} />
          <span className="sep" />
          <Button variant="bare" className="back" onClick={home}>
            首頁
          </Button>
        </div>
        <div className="desktop">{toolbar}</div>
        <Button variant="bare" aria-label="使用說明" onClick={help}>
          <Info />
        </Button>
      </header>
      <div className="import">
        <div>
          <div
            className="drop"
            onDragOver={(e) => {
              e.preventDefault();
              e.currentTarget.classList.add("drag");
            }}
            onDragLeave={(e) => e.currentTarget.classList.remove("drag")}
            onDrop={(e) => {
              e.preventDefault();
              e.currentTarget.classList.remove("drag");
              upload(e.dataTransfer.files);
            }}
          >
            <h1>
              {task === "join"
                ? "加入要合併的 CSV 檔案"
                : "加入 CSV，開始" + (task === "quality" ? "檢查" : "") + tasks.find((t) => t.id === task).label}
            </h1>
            <Button variant="primary" onClick={pick} disabled={busy}>
              <Upload />
              選擇 CSV 檔案
            </Button>
            <small>
              <span className="desktop">也可以拖放檔案到這裡　·　</span>支援 UTF-8 與 Big5 編碼，可一次匯入多檔
            </small>
          </div>
          <div className="sample">
            <Button variant="text" disabled={busy} onClick={trySample}>
              <Table2 />
              用訂單與會員範例試試 <ArrowRight />
            </Button>
          </div>
          <div className="homefoot">
            <small>
              <Lock /> 本機處理，重新整理後清除檔案，保留已存集合
            </small>
          </div>
        </div>
      </div>
      <div className="mobile-bar">{toolbar}</div>
    </main>
  );
}
