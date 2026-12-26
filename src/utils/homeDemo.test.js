import { describe, it, expect } from "vitest";
import { buildHomeDemo } from "./homeDemo.js";

describe("buildHomeDemo", () => {
  const demo = buildHomeDemo();

  it("keeps the counts the home page text relies on", () => {
    expect(demo.join.totals).toEqual({ left: 24, inner: 22, outer: 25 });
    expect(demo.join.matched).toBe(22);
    expect(demo.result.headers).toHaveLength(9);
    expect(demo.quality.overallCompleteness).toBe(95.8);
  });

  it("shows one row for each way a row can match, with the join types that keep it", () => {
    expect(demo.join.cases.map((c) => [c.cells[0], c.cells[1], c.keptBy])).toEqual([
      ["A260031", "M1001", ["left", "inner", "outer"]],
      ["A260036", "M1099", ["left", "outer"]],
      ["", "M1015", ["outer"]],
    ]);
  });

  it("links every order in the first picture to a listed member and a merged row", () => {
    const { orders, members, merged } = demo.link;
    const keys = orders.rows.map((r) => r[2]);
    expect(new Set(keys).size).toBe(5);
    expect(members.rows.map((r) => r[0]).sort()).toEqual([...keys].sort());
    expect(merged.map((r) => r[1])).toEqual(keys);
    expect(merged.every((r) => r[3] && r[4])).toBe(true);
  });

  it("has a distribution for each explore tab", () => {
    expect(demo.explore.amount.histogram.reduce((n, b) => n + b.count, 0)).toBe(24);
    expect(demo.explore.city.missing).toBe(5);
    expect(demo.explore.payment.map((g) => g.category)).toEqual(["信用卡", "行動支付", "現金"]);
  });
});
