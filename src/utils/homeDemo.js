import { sampleTables } from "./sampleFiles.js";
import { buildOutputCols } from "./outputColumns.js";
import { computeMerge } from "./csv.js";
import { analyzeDataQuality } from "./quality.js";
import { buildColumnDistribution, buildGroupedNumericStats } from "./distribution.js";

const KEY = "會員編號";

// Everything the home page demos show, worked out by the real engine from the
// sample tables, so the page can't drift from what the tools do.
export function buildHomeDemo() {
  // the parser returns strings, so the demo rows are strings too
  const [orders, members] = sampleTables().map((t, i) => ({
    ...t,
    id: "demo" + i,
    rows: t.rows.map((r) => r.map(String)),
  }));
  const files = [orders, members];
  const cols = buildOutputCols(
    files,
    Object.fromEntries(files.map((f) => [f.id, new Set(f.headers)])),
    [],
    {},
    [{ fileId: members.id, column: KEY, baseFileId: orders.id, baseColumn: KEY }],
  );
  const joinConfig = { [members.id]: { baseKey: KEY, theirKey: KEY } };
  const matchCounts = {};
  const merges = Object.fromEntries(
    ["left", "inner", "outer"].map((type) => {
      const counts = type === "left" ? matchCounts : {};
      return [type, computeMerge(orders, [members], cols, joinConfig, type, counts)];
    }),
  );
  const { left, outer } = merges;
  const headers = left.columns.map((c) => c.label);
  const at = (name) => headers.indexOf(name);
  // the first rows, picked by column name
  const pick = (table, names, n) =>
    table.rows.slice(0, n).map((r) => names.map((name) => table.headers.indexOf(name)).map((i) => r[i]));

  // One row of each fate: an order with a member, one without, a member without orders.
  const [order, level] = [at("訂單編號"), at("會員等級")];
  const cases = [
    outer.rows.find((r) => r[order] && r[level]),
    outer.rows.find((r) => !r[level]),
    outer.rows.find((r) => !r[order]),
  ].map((row) => ({
    cells: ["訂單編號", KEY, "訂單金額", "會員等級", "居住縣市"].map((name) => row[at(name)]),
    keptBy: Object.keys(merges).filter((type) =>
      merges[type].rows.some((r) => r[order] === row[order] && r[at(KEY)] === row[at(KEY)]),
    ),
  }));

  const linked = pick(orders, ["訂單編號", "訂單金額", KEY], 5);
  const linkedKeys = new Set(linked.map((r) => r[2]));

  return {
    result: { headers, rows: left.rows, total: left.total },
    link: {
      orders: { name: orders.name, total: orders.rows.length, rows: linked },
      members: {
        name: members.name,
        total: members.rows.length,
        rows: members.rows.filter((r) => linkedKeys.has(r[0])).map((r) => r.slice(0, 3)),
      },
      merged: pick({ headers, rows: left.rows }, ["訂單編號", KEY, "訂單金額", "會員等級", "居住縣市"], 5),
    },
    join: {
      totals: Object.fromEntries(Object.entries(merges).map(([type, m]) => [type, m.total])),
      matched: matchCounts[members.id],
      cases,
    },
    explore: {
      amount: buildColumnDistribution(left.rows, at("訂單金額")),
      city: buildColumnDistribution(left.rows, at("居住縣市")),
      payment: buildGroupedNumericStats(left.rows, at("付款方式"), at("訂單金額")),
    },
    quality: analyzeDataQuality(left),
  };
}
