import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Meter, Venn, joinTypes } from "./WorkspacePanels.jsx";
import { Button, Checkbox, Input } from "./ui/index.js";
import { arrayMove } from "../utils/outputColumns.js";

const fmt = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

function Table({ children }) {
  return (
    <div className="lp-table">
      <table>{children}</table>
    </div>
  );
}
function Caption({ name, children }) {
  return (
    <div className="lp-caption">
      <b>{name}</b>
      <span>{children}</span>
    </div>
  );
}

// Two sample files side by side, a line per matching key, and the merged rows
// below. `narrow` marks the columns that phones leave out.
export function LinkDemo({ demo }) {
  const { orders, members, merged } = demo.link;
  const [active, setActive] = useState(merged[1][1]);
  const [lines, setLines] = useState([]);
  const root = useRef(null);
  useEffect(() => {
    const measure = () => {
      const box = root.current.getBoundingClientRect();
      const rowOf = (side, key) =>
        root.current.querySelector(`[data-side="${side}"] [data-key="${key}"]`).getBoundingClientRect();
      setLines(
        orders.rows.map(([, , key]) => {
          const a = rowOf("a", key);
          const b = rowOf("b", key);
          const [x1, x2] = [a.right - box.left, b.left - box.left];
          const [y1, y2] = [a, b].map((r) => r.top + r.height / 2 - box.top);
          const mid = (x1 + x2) / 2;
          return { key, d: `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}` };
        }),
      );
    };
    const observer = new ResizeObserver(measure); // also runs once at the start
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [orders]);
  const row = (key) => ({
    "data-key": key,
    className: key === active ? "on" : undefined,
    onClick: () => setActive(key),
  });
  return (
    <div className="lp-link" ref={root}>
      <svg aria-hidden="true">
        {[...lines]
          .sort((a, b) => (a.key === active) - (b.key === active))
          .map(({ key, d }) => (
            <path key={key} d={d} className={key === active ? "on" : undefined} />
          ))}
      </svg>
      <div className="lp-pair">
        <div data-side="a">
          <Caption name={orders.name}>{orders.total} 列</Caption>
          <Table>
            <thead>
              <tr>
                <th className="narrow">訂單編號</th>
                <th className="num">訂單金額</th>
                <th>會員編號</th>
              </tr>
            </thead>
            <tbody>
              {orders.rows.map(([order, amount, key]) => (
                <tr key={key} {...row(key)}>
                  <td className="narrow">{order}</td>
                  <td className="num">{amount}</td>
                  <td className="key">{key}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
        <div data-side="b">
          <Caption name={members.name}>{members.total} 列</Caption>
          <Table>
            <thead>
              <tr>
                <th className="joined">會員編號</th>
                <th className="joined narrow">會員等級</th>
                <th className="joined">居住縣市</th>
              </tr>
            </thead>
            <tbody>
              {members.rows.map(([key, level, city]) => (
                <tr key={key} {...row(key)}>
                  <td className="joined key">{key}</td>
                  <td className="joined narrow">{level}</td>
                  <td className="joined">{city}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      </div>
      <div>
        <Caption name="合併結果">
          {demo.result.total} 列、{demo.result.headers.length} 欄
        </Caption>
        <Table>
          <thead>
            <tr>
              <th>訂單編號</th>
              <th>會員編號</th>
              <th className="num">訂單金額</th>
              <th className="joined">等級</th>
              <th className="joined">縣市</th>
            </tr>
          </thead>
          <tbody>
            {merged.map(([order, key, amount, level, city]) => (
              <tr key={key} {...row(key)}>
                <td>{order}</td>
                <td>
                  <Button variant="text" aria-pressed={key === active}>
                    {key}
                  </Button>
                </td>
                <td className="num">{amount}</td>
                <td className="joined">{level}</td>
                <td className="joined">{city}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <p>範例資料的一部分。點任何一列，看它對到哪位會員。</p>
    </div>
  );
}

const joinText = {
  left: "保留所有訂單，找不到會員的欄位留空。",
  inner: "只保留兩邊都對得上的訂單。",
  outer: "訂單和會員都保留，沒下過單的會員也會列出。",
};
export function JoinDemo({ demo }) {
  const { totals, matched, cases } = demo.join;
  const [type, setType] = useState("left");
  return (
    <>
      <div className="choices" role="group" aria-label="保留方式">
        {joinTypes.map(([id, label]) => (
          <Button
            key={id}
            aria-pressed={type === id}
            className={type === id ? "active" : undefined}
            onClick={() => setType(id)}
          >
            <Venn type={id} />
            {label}
          </Button>
        ))}
      </div>
      <div className="lp-sum">
        <b className="stat">{totals[type]} 列</b>
        <small>{joinText[type]}</small>
      </div>
      <Table>
        <thead>
          <tr>
            <th>訂單編號</th>
            <th>會員編號</th>
            <th className="num narrow">訂單金額</th>
            <th className="joined">等級</th>
            <th className="joined narrow">縣市</th>
            <th>結果</th>
          </tr>
        </thead>
        <tbody>
          {cases.map(({ cells, keptBy }) => {
            const kept = keptBy.includes(type);
            const show = (value) => value || (kept && <span className="lp-blank">空白</span>);
            const [order, key, amount, level, city] = cells;
            return (
              <tr key={key} className={kept ? undefined : "off"}>
                <td>{show(order)}</td>
                <td>{key}</td>
                <td className="num narrow">{show(amount)}</td>
                <td className="joined">{show(level)}</td>
                <td className="joined narrow">{show(city)}</td>
                <td className="fate">{kept ? "保留" : "不保留"}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      <div className="note">
        <b>
          訂單配對成功 {matched} / {totals.left} 列
        </b>
        <Meter percent={(100 * matched) / totals.left} />
        {totals.left - matched} 列訂單的會員編號不在會員資料裡
      </div>
    </>
  );
}

function Chips({ items }) {
  return (
    <div className="lp-chips">
      {items.map((text) => (
        <span className="tag" key={text}>
          {text}
        </span>
      ))}
    </div>
  );
}
function Bars({ rows }) {
  const max = Math.max(...rows.map((r) => r.value));
  return rows.map(({ name, value, label }) => (
    <div className="lp-bar" key={name}>
      <span>{name}</span>
      <Meter percent={(100 * value) / max} />
      <span>{label}</span>
    </div>
  ));
}
function AmountView({ amount }) {
  const { stats, histogram, total } = amount;
  const max = Math.max(...histogram.map((b) => b.count));
  return (
    <>
      <Chips
        items={[
          `${total} 筆`,
          `最低 ${fmt(stats.min)}`,
          `最高 ${fmt(stats.max)}`,
          `平均 ${fmt(stats.avg)}`,
          `中位數 ${fmt(stats.median)}`,
        ]}
      />
      <div className="lp-hist">
        {histogram.map((b) => (
          <div key={b.binStart}>
            {b.count || ""}
            <i style={{ height: (84 * b.count) / max + "%" }} />
          </div>
        ))}
      </div>
      <div className="lp-axis">
        <span>{fmt(stats.min)}</span>
        <span>訂單金額，長條上是筆數</span>
        <span>{fmt(stats.max)}</span>
      </div>
    </>
  );
}
function CityView({ city }) {
  return (
    <>
      <Chips items={[`已填 ${city.filled} 筆`, `缺漏 ${city.missing} 筆`, `不重複 ${city.uniqueCount} 個`]} />
      <Bars
        rows={city.topValues.map((t) => ({ name: t.value, value: t.count, label: `${t.count} 筆 ${t.pct}%` }))}
      />
    </>
  );
}
function PaymentView({ payment }) {
  return (
    <>
      <div className="lp-sum">
        <b>各付款方式的平均訂單金額</b>
      </div>
      <Bars rows={payment.map((g) => ({ name: g.category, value: g.avg, label: fmt(g.avg) }))} />
    </>
  );
}
const views = [
  ["訂單金額", AmountView],
  ["居住縣市", CityView],
  ["付款方式 × 金額", PaymentView],
];
export function ExploreDemo({ demo }) {
  const [index, setIndex] = useState(0);
  const View = views[index][1];
  return (
    <>
      <div className="choices" role="group" aria-label="要看的欄位">
        {views.map(([label], i) => (
          <Button
            key={label}
            aria-pressed={i === index}
            className={i === index ? "active" : undefined}
            onClick={() => setIndex(i)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="lp-view">
        <View {...demo.explore} />
      </div>
    </>
  );
}

const startColumns = [
  { column: "會員編號", name: "會員編號", on: true },
  { column: "訂單編號", name: "訂單編號", on: true },
  { column: "訂單金額", name: "金額", on: true },
  { column: "會員等級", name: "等級", on: true },
  { column: "加入年份", name: "加入年份", on: false },
];
export function ColumnsDemo({ demo }) {
  const { headers, rows } = demo.result;
  const [cols, setCols] = useState(startColumns);
  const edit = (column, change) =>
    setCols((list) => list.map((c) => (c.column === column ? { ...c, ...change } : c)));
  const shown = cols.filter((c) => c.on);
  return (
    <div className="lp-columns">
      <div>
        {cols.map(({ column, name, on }, i) => (
          <div className="fields row" key={column}>
            <Checkbox
              aria-label={"輸出 " + column}
              checked={on}
              onChange={(e) => edit(column, { on: e.target.checked })}
            />
            <Input
              aria-label={column + " 的輸出欄名"}
              value={name}
              disabled={!on}
              onChange={(e) => edit(column, { name: e.target.value })}
            />
            <Button
              aria-label={column + " 上移"}
              aria-disabled={!i}
              onClick={() => i && setCols((list) => arrayMove(list, i, i - 1))}
            >
              <ArrowUp />
            </Button>
          </div>
        ))}
      </div>
      <div>
        <div className="lp-sum">
          <b>輸出結果</b>
          <small>{shown.length} 欄</small>
        </div>
        {shown.length ? (
          <Table>
            <thead>
              <tr>
                {shown.map((c) => (
                  <th key={c.column}>{c.name || c.column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 5).map((r) => (
                <tr key={r[0]}>
                  {shown.map((c) => (
                    <td key={c.column}>{r[headers.indexOf(c.column)]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p>請至少勾選一欄。</p>
        )}
        <small>
          範例共有 {headers.length} 欄，這裡列出其中 {cols.length} 欄。
        </small>
      </div>
    </div>
  );
}

export function QualityDemo({ demo }) {
  const { overallCompleteness, totalCells, totalFilledCells, totalRows, colStats } = demo.quality;
  const gaps = colStats.filter((c) => c.emptyCount).sort((a, b) => b.emptyCount - a.emptyCount);
  return (
    <>
      <div className="note">
        合併結果的資料完整度
        <b className="stat">{overallCompleteness}%</b>
        <Meter percent={overallCompleteness} />
        {totalCells - totalFilledCells} 個空白儲存格，共 {totalRows} 列
      </div>
      {gaps.map((c) => (
        <div className="lp-gap" key={c.id}>
          <div className="spread">
            <b>{c.outputName}</b>
            <small>
              {c.emptyCount} 筆缺漏，{c.uniqueCount} 個不重複值
            </small>
          </div>
          <Meter percent={c.completenessPct} />
        </div>
      ))}
      <small>其他 {colStats.length - gaps.length} 欄沒有缺漏。</small>
    </>
  );
}
