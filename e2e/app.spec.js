import { readFile } from "node:fs/promises";
import { test, expect, look, layoutFaults, ringOverText } from "./look.js";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const summary = (page) => page.locator(".summary small");

// On phones a tool's panel is a dialog over the toolbar, so leave it first.
async function openTool(page, isMobile, name) {
  if (isMobile && (await button(page, "關閉面板").isVisible())) await button(page, "關閉面板").click();
  await page.getByRole("navigation", { name: "資料工具" }).getByRole("button", { name }).click();
}
async function openSample(page) {
  await page.goto("./#/app");
  await page.getByRole("button", { name: "用訂單與會員範例試試" }).click();
  await expect(page.getByText("22 / 24 列")).toBeVisible();
}

test("home page", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".lp-link path")).toHaveCount(5);
  await look(page, "home-top");

  const tool = (id) => page.locator("#" + id);
  await button(tool("join"), "全外合併").click();
  await expect(tool("join")).toContainText("25 列");
  await look(page, "home-join", tool("join"));
  await look(page, "home-explore-amount", tool("explore"));
  await button(tool("explore"), "居住縣市").click();
  await look(page, "home-explore-city", tool("explore"));
  await button(tool("explore"), "付款方式 × 金額").click();
  await look(page, "home-explore-payment", tool("explore"));
  await look(page, "home-columns", tool("columns"));
  await look(page, "home-quality", tool("quality"));
  await look(page, "home-end", page.locator(".lp-end"));
});

test("merge the sample files", async ({ page }) => {
  await page.goto("./#/app");
  await look(page, "import");
  await openSample(page);
  await look(page, "join");
  await button(page, "全外合併").click();
  await expect(summary(page)).toContainText("25 列");
  await page.getByText("空白鍵不參與配對").scrollIntoViewIfNeeded();
  await look(page, "join-end");
  await button(page, "確認比對設定").click();
  await expect(summary(page)).toContainText("9 欄");
  await look(page, "result");
  await button(page, "會員資料.csv").click();
  await expect(summary(page)).toContainText("15 列");
  await look(page, "source");
});

test("explore the result", async ({ page, isMobile }) => {
  await openSample(page);
  await openTool(page, isMobile, "探索資料");
  await expect(page.locator(".explore-panel-title")).toContainText("訂單金額");
  await look(page, "explore");

  await button(page, "加入第二個欄位比較").click();
  await page.getByLabel("B 的欄位").selectOption("付款方式");
  await expect(page.getByText("各類別的")).toBeVisible();
  await look(page, "explore-average", page.locator(".explore-panel"));

  await page.getByLabel("A 的欄位").selectOption("會員等級");
  await expect(page.getByRole("region", { name: "會員等級 × 付款方式" })).toBeVisible();
  await look(page, "explore-cross", page.locator(".explore-panel"));

  await page.getByLabel("A 的欄位").selectOption("加入年份");
  await page.getByLabel("B 的檔案").selectOption({ label: "會員資料.csv" });
  await page.getByLabel("B 的欄位").selectOption("加入年份");
  await expect(page.locator(".bar-chart-legend")).toBeVisible();
  await look(page, "explore-years", page.locator(".explore-panel"));
});

test("choose and rename columns", async ({ page, isMobile }) => {
  await openSample(page);
  await openTool(page, isMobile, "整理欄位");
  await look(page, "columns");
  await page.getByLabel("搜尋來源或欄位名稱").fill("會員");
  await page.getByRole("button", { name: /^清除這/ }).click();
  await expect(button(page, "復原")).toBeVisible();
  await look(page, "columns-search");
  await button(page, "復原").click();

  await button(page, "批次編輯").click();
  await expect(page.locator(".out-table")).toBeVisible();
  await look(page, "batch-edit");
  await button(page, "關閉").click();

  await button(page, "欄位集合").click();
  await look(page, "collection-columns");
  await button(page, "管理欄位集合").click();
  await look(page, "collections");
  await button(page, "新增集合").click();
  await look(page, "collection-form");
});

test("check data quality", async ({ page, isMobile }) => {
  await openSample(page);
  await button(page, "確認比對設定").click();
  await openTool(page, isMobile, "資料品質");
  await expect(page.locator(".stat")).toHaveText("95.8%");
  await look(page, "quality");
  await button(page, "詳細報告與複製 TSV").click();
  await expect(page.locator(".quality-table")).toBeVisible();
  await look(page, "quality-report");
});

test("merge and download own files", async ({ page }) => {
  const file = (name, content) => ({ name, mimeType: "text/csv", buffer: Buffer.from(content) });
  const input = page.locator("input[type=file]");
  await page.goto("./#/app");
  await input.setInputFiles([
    file("訂單.csv", "訂單,會員編號\nA1,M1\nA2,M2\nA3,M9\n"),
    // "會員編號,城市 / M1,台北 / M2,城市" in Big5
    file("會員.csv", Buffer.from("b77cadfbbd73b8b92cabb0a5ab0a4d312ca578a55f0a4d322cabb0a5ab0a", "hex")),
  ]);
  await expect(page.getByText("2 / 3 列")).toBeVisible();
  await button(page, "確認比對設定").click();
  await button(page, "會員.csv").click();
  await expect(page.locator(".tag")).toHaveText("Big5");
  await look(page, "big5-source");

  await button(page, "輸出結果").click();
  const downloading = page.waitForEvent("download");
  await button(page, "下載 CSV").click();
  const csv = await readFile(await (await downloading).path(), "utf8");
  expect(csv.replace(/\r\n/g, "\n").trimEnd()).toBe("\uFEFF訂單,會員編號,城市\nA1,M1,台北\nA2,M2,城市\nA3,M9,");

  await input.setInputFiles([file("備註.txt", "not a csv")]);
  await expect(page.getByRole("dialog", { name: "有檔案沒有匯入" })).toBeVisible();
  await look(page, "import-failed");
});

test("focus ring leaves the text readable", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no Tab key");
  await page.goto("./");
  expect.soft(await ringOverText(page)).toEqual([]);
  await page.locator(".lp-link td button").first().focus();
  await look(page, "ring-home", page.locator(".lp-link"));

  await openSample(page);
  expect.soft(await ringOverText(page)).toEqual([]);
  await page.locator(".grid th button").first().focus();
  await look(page, "ring-workbench", page.locator(".sheet"));
});

test("the layout check notices faults", async ({ page }) => {
  await page.goto("./#/app");
  await page.addStyleTag({ content: ".drop .primary { width: 2000px; flex: none }" });
  expect((await layoutFaults(page)).join()).toContain("cut off sideways");
  await page.addStyleTag({ content: ".homefoot { position: fixed; inset: 0 }" });
  expect((await layoutFaults(page)).join()).toContain("covered by");
});
