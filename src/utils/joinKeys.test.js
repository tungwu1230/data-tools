import { describe, it, expect } from "vitest";
import { suggestKeys } from "./joinKeys.js";

const file = (headers, rows) => ({ headers, rows });

describe("suggestKeys", () => {
  it("prefers the same-named column that identifies rows over one that merely repeats", () => {
    const orders = file(
      ["city", "member"],
      [
        ["臺北市", "M1"],
        ["臺中市", "M2"],
        ["臺北市", "M3"],
        ["臺中市", "M9"],
      ],
    );
    const members = file(
      ["member", "city"],
      [
        ["M1", "臺北市"],
        ["M2", "臺中市"],
        ["M3", "臺北市"],
        ["M4", "臺中市"],
        ["M5", "臺北市"],
      ],
    );
    expect(suggestKeys(orders, members)).toEqual({ baseKey: "member", theirKey: "member" });
  });

  it("suggests nothing when the same-named column matches no row", () => {
    const sales = file(
      ["order", "amount"],
      [
        ["A-1", "13"],
        ["A-2", "26"],
      ],
    );
    const customers = file(
      ["cust_no", "amount"],
      [
        ["C000", "0"],
        ["C001", "1"],
      ],
    );
    expect(suggestKeys(sales, customers)).toEqual({ baseKey: "", theirKey: "" });
  });

  it("finds a key whose name differs when the contents clearly match", () => {
    const sales = file(
      ["customer", "amount"],
      [
        ["C001", "1"],
        ["C002", "2"],
        ["C001", "3"],
      ],
    );
    const customers = file(
      ["cust_no", "amount"],
      [
        ["C001", "90"],
        ["C002", "91"],
        ["C003", "92"],
      ],
    );
    expect(suggestKeys(sales, customers)).toEqual({ baseKey: "customer", theirKey: "cust_no" });
  });

  it("does not pair differently named columns on short numbers", () => {
    const sales = file(["order_id"], [["1"], ["2"], ["3"]]);
    const stock = file(["qty"], [["1"], ["2"], ["3"]]);
    expect(suggestKeys(sales, stock)).toEqual({ baseKey: "", theirKey: "" });
  });

  it("ignores blank cells and falls back to names when a file has no rows", () => {
    expect(suggestKeys(file(["id"], [[""], [undefined]]), file(["id"], [[""]]))).toEqual({
      baseKey: "",
      theirKey: "",
    });
    expect(suggestKeys(file(["id"], []), file(["x", "id"], [["1", "2"]]))).toEqual({
      baseKey: "id",
      theirKey: "id",
    });
  });

  it("scans the whole secondary file, not just a sample", () => {
    const rows = Array.from({ length: 5000 }, (_, i) => ["K" + i]);
    expect(suggestKeys(file(["id"], [["K4999"], ["K4998"]]), file(["id"], rows))).toEqual({
      baseKey: "id",
      theirKey: "id",
    });
  });
});
