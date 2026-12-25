import {
  ChartNoAxesColumn,
  Columns3,
  CircleCheck,
  GitMerge,
  Table2,
  Lock,
  Upload,
  ArrowRight,
  Info,
} from "lucide-react";
import { TaskArt, logo } from "./TaskArt.jsx";
import { sampleFiles } from "../utils/sampleFiles.js";
import { Button } from "./ui/index.js";

export const tasks = [
  { id: "join", label: "合併 CSV", desc: "用共同欄位串接資料", Icon: GitMerge },
  { id: "explore", label: "探索資料", desc: "查看數值與類別分布", Icon: ChartNoAxesColumn },
  { id: "columns", label: "整理欄位", desc: "選取、排序與改名", Icon: Columns3 },
  { id: "quality", label: "資料品質", desc: "找出缺漏與不重複值", Icon: CircleCheck },
];
export function Brand({ home }) {
  return (
    <Button className="brand" aria-label="首頁" onClick={home}>
      {logo}
      <span>Data Tools</span>
    </Button>
  );
}
export function Toolbar({ active, choose }) {
  return (
    <nav className="toolbar" aria-label="資料工具">
      {tasks.map(({ id, label, Icon }) => (
        <Button
          className={"tool " + (active === id ? "active" : "")}
          key={id}
          aria-pressed={active === id}
          onClick={() => choose(id)}
        >
          <Icon />
          {label}
        </Button>
      ))}
    </nav>
  );
}
export function WorkspaceHome({ task, choose, pick, upload, help, resume, busy }) {
  return (
    <>
      <header>
        <Brand />
        <div className="row">
          {resume ? (
            <Button variant="text" onClick={resume}>
              返回工作台 →
            </Button>
          ) : (
            <small className="desktop">
              <Lock /> 檔案只在此裝置處理
            </small>
          )}
          <Button variant="bare" aria-label="使用說明" onClick={help}>
            <Info />
          </Button>
        </div>
      </header>
      <main className="home">
        <h1>想怎麼處理 CSV？</h1>
        <p className="lead">選一項工作開始，匯入後隨時可以切換工具。</p>
        <div className="cards">
          {tasks.map(({ id, label, desc }, i) => (
            <Button
              key={id}
              className={"card " + (task === id ? "active" : "")}
              aria-pressed={task === id}
              onClick={() => choose(id)}
            >
              <i className="dot" />
              <TaskArt index={i} />
              <b>{label}</b>
              <small>{desc}</small>
            </Button>
          ))}
        </div>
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
          <h2>
            {resume
              ? "將檔案加入目前工作台"
              : task === "join"
                ? "加入要合併的 CSV 檔案"
                : "加入 CSV，開始" + tasks.find((t) => t.id === task).label}
          </h2>
          <Button variant="primary" onClick={pick} disabled={busy}>
            <Upload />
            選擇 CSV 檔案
          </Button>
          <small>
            <span className="desktop">也可以拖放檔案到這裡　·　</span>支援 UTF-8 與 Big5 編碼，可一次匯入多檔
          </small>
        </div>
        <div className="sample">
          {resume ? (
            <Button variant="text" onClick={resume}>
              使用現有資料 <ArrowRight />
            </Button>
          ) : (
            <Button variant="text" disabled={busy} onClick={() => upload(sampleFiles(), true)}>
              <Table2 />
              用訂單與會員範例試試 <ArrowRight />
            </Button>
          )}
        </div>
        <div className="homefoot">
          <small>
            <Lock /> 本機處理，重新整理後清除檔案，保留已存集合
          </small>
          <small className="desktop">Data Tools　/　CSV 工作台</small>
        </div>
      </main>
    </>
  );
}
