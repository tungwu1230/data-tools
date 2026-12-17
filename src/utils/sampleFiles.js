import Papa from "papaparse";
export function sampleFiles() {
  const names = ["訂單明細", "會員資料"],
    heads = [
      ["訂單編號", "會員編號", "訂單日期", "訂單金額", "門市代碼", "付款方式"],
      ["會員編號", "會員等級", "居住縣市", "加入年份"],
    ],
    cities = ["臺北市", "臺中市", "新北市", "高雄市", "新竹市"],
    mid = (i) => "M" + (1001 + i),
    rows = [
      Array.from({ length: 24 }, (_, i) => [
        "A" + (260031 + i),
        mid((i * 5) % 14),
        "2026/12/" + String(1 + Math.floor(i / 3)).padStart(2, 0),
        [1280, 690, 2450, 850, 399, 1680, 720, 990, 2150][i % 9] + i * 10,
        "S0" + ((i % 3) + 1),
        ["信用卡", "行動支付", "現金"][i % 3],
      ]),
      Array.from({ length: 15 }, (_, i) => [
        mid(i),
        ["一般", "金卡", "銀卡"][i % 3],
        i === 7 ? "" : cities[i % 5],
        2021 + (i % 5),
      ]),
    ];
  rows[0][5][1] = "M1099";
  rows[0][18][1] = "M1098";
  rows[1][4][2] = "";
  return names.map(
    (name, i) => new File([Papa.unparse([heads[i], ...rows[i]])], name + ".csv", { type: "text/csv" }),
  );
}
