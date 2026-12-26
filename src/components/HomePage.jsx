import { useEffect, useMemo } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { Brand, tasks } from "./Toolbar.jsx";
import { TaskArt } from "./TaskArt.jsx";
import { Button } from "./ui/index.js";
import { ColumnsDemo, ExploreDemo, JoinDemo, LinkDemo, QualityDemo } from "./HomeDemos.jsx";
import { buildHomeDemo } from "../utils/homeDemo.js";

const steps = [
  ["加入檔案", "選擇或拖放 CSV，可以一次加入多份。"],
  ["確認比對欄位", "工具會依欄名與內容先推薦一組。"],
  ["下載 CSV", "改過的欄名和順序都會套用。"],
];
// text, button and demo of each tool, by id; names and order come from `tasks`
const tools = {
  join: {
    text: "不是每一列都對得上。先看有幾列配對成功，再決定對不上的資料要不要留下。",
    action: "開始合併",
    Demo: JoinDemo,
  },
  explore: {
    text: "選一個欄位，就能看到數值或類別的分布。再加入第二個欄位，可以比較兩者的關係。",
    action: "開始探索",
    Demo: ExploreDemo,
  },
  columns: {
    text: "取消勾選不要的欄位，改成看得懂的名稱，再排好順序。輸出的檔案就照這個樣子。",
    action: "開始整理",
    Demo: ColumnsDemo,
  },
  quality: {
    text: "交出檔案之前，先看哪些欄位有空白、各有幾筆，以及每欄有多少個不重複值。",
    action: "檢查資料",
    Demo: QualityDemo,
  },
};

export default function HomePage({ files, open, trySample, busy }) {
  const demo = useMemo(buildHomeDemo, []);
  const working = files.length > 0;
  const enter = working ? "返回工作台" : "開啟工作台";
  useEffect(() => {
    const id = window.location.hash.slice(1);
    const section = tools[id] && document.getElementById(id);
    if (section) section.scrollIntoView();
    else window.scrollTo(0, 0);
  }, []);
  return (
    <div className="landing">
      <header>
        <Brand home={() => window.scrollTo(0, 0)} />
        <nav className="row" aria-label="功能介紹">
          {tasks.map(({ id, label }) => (
            <a key={id} href={"#" + id}>
              {label}
            </a>
          ))}
          <Button variant="primary" onClick={() => open()}>
            {enter}
          </Button>
        </nav>
      </header>
      {working && (
        <p className="lp-kept">
          工作台裡還有 {files.length} 份檔案：{files.map((f) => f.name).join("、")}
        </p>
      )}
      <main>
        <section className="lp-hero lp-band">
          <div className="lp-wrap">
            <div>
              <h1>
                把多份 CSV
                <br />
                合成一份
              </h1>
              <p>選好兩邊共同的欄位，資料就會自動對上。之後可以看分布、整理欄位、找出缺漏，再下載結果。</p>
              <div className="row wrap">
                <Button className="lp-start" onClick={() => open(working ? undefined : "join")}>
                  {working ? "返回工作台" : "開始使用"}
                </Button>
                {!working && (
                  <Button className="lp-try" onClick={trySample} disabled={busy}>
                    用範例試試
                  </Button>
                )}
              </div>
              <p className="lp-safe">
                <Lock /> 檔案只在你的瀏覽器裡處理，不會上傳
              </p>
            </div>
            <LinkDemo demo={demo} />
          </div>
        </section>
        <section className="lp-steps lp-band" aria-label="使用步驟">
          <ol className="lp-wrap">
            {steps.map(([title, text], i) => (
              <li key={title}>
                <i>{i + 1}</i>
                <b>{title}</b>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </section>
        <div className="lp-band">
          <div className="lp-wrap">
            {tasks.map(({ id, label }, i) => {
              const { text, action, Demo } = tools[id];
              return (
                <section className="lp-tool" id={id} key={id}>
                  <div>
                    <TaskArt index={i} />
                    <h2>{label}</h2>
                    <p>{text}</p>
                    <Button variant="primary" onClick={() => open(id)}>
                      {action} <ArrowRight />
                    </Button>
                  </div>
                  <div className="lp-demo">
                    <Demo demo={demo} />
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </main>
      <section className="lp-end lp-band">
        <div className="lp-wrap">
          <div>
            <h2>檔案一直留在你的裝置</h2>
            <ul>
              <li>重新整理或關閉頁面，匯入的檔案就會清除。</li>
              <li>存好的欄位集合會保留，下次可以再用。</li>
              <li>支援 UTF-8 與 Big5 編碼的 CSV。</li>
            </ul>
          </div>
          <Button variant="primary" onClick={() => open()}>
            {enter} <ArrowRight />
          </Button>
        </div>
      </section>
      <footer>Data Tools / CSV 工作台</footer>
    </div>
  );
}
