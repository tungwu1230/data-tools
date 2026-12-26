import { ChartNoAxesColumn, Columns3, CircleCheck, GitMerge } from "lucide-react";
import { logo } from "./TaskArt.jsx";
import { Button } from "./ui/index.js";

export const tasks = [
  { id: "join", label: "合併 CSV", desc: "用共同欄位串接資料", Icon: GitMerge },
  { id: "explore", label: "探索資料", desc: "查看數值與類別分布", Icon: ChartNoAxesColumn },
  { id: "columns", label: "整理欄位", desc: "選取、排序與改名", Icon: Columns3 },
  { id: "quality", label: "資料品質", desc: "找出缺漏與不重複值", Icon: CircleCheck },
];
export function Brand({ home }) {
  return (
    <Button className="brand" aria-label="Data Tools 首頁" onClick={home}>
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
