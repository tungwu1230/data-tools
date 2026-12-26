import Papa from "papaparse";

// The orders and members behind "用範例試試". The home page demos use the same
// tables (utils/homeDemo.js), so what they show matches what the sample gives.
export function sampleTables() {
  const cities = ["臺北市", "臺中市", "新北市", "高雄市", "新竹市"];
  const member = (i) => "M" + (1001 + i);
  const orders = Array.from({ length: 24 }, (_, i) => [
    "A" + (260031 + i),
    member((i * 5) % 14),
    "2026/12/" + String(1 + Math.floor(i / 3)).padStart(2, 0),
    [1280, 690, 2450, 850, 399, 1680, 720, 990, 2150][i % 9] + i * 10,
    "S0" + ((i % 3) + 1),
    ["信用卡", "行動支付", "現金"][i % 3],
  ]);
  const members = Array.from({ length: 15 }, (_, i) => [
    member(i),
    ["一般", "金卡", "銀卡"][i % 3],
    i === 7 ? "" : cities[i % 5],
    2021 + (i % 5),
  ]);
  // two orders without a member, one more member without a city
  orders[5][1] = "M1099";
  orders[18][1] = "M1098";
  members[4][2] = "";
  return [
    {
      name: "訂單明細",
      headers: ["訂單編號", "會員編號", "訂單日期", "訂單金額", "門市代碼", "付款方式"],
      rows: orders,
    },
    { name: "會員資料", headers: ["會員編號", "會員等級", "居住縣市", "加入年份"], rows: members },
  ];
}

export function sampleFiles() {
  return sampleTables().map(
    ({ name, headers, rows }) =>
      new File([Papa.unparse([headers, ...rows])], name + ".csv", { type: "text/csv" }),
  );
}
