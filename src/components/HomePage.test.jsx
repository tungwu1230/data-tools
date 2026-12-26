import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "./HomePage.jsx";
import ImportScreen from "./ImportScreen.jsx";

const noop = () => {};
const home = (files = []) => renderToStaticMarkup(<HomePage files={files} open={noop} trySample={noop} />);

describe("HomePage", () => {
  it("shows a demo and a way in for each tool", () => {
    const html = home();
    for (const id of ["join", "explore", "columns", "quality"]) expect(html).toContain(`<section class="lp-tool" id="${id}"`);
    for (const action of ["開始合併", "開始探索", "開始整理", "檢查資料"]) expect(html).toContain(action);
    expect(html).toContain("訂單配對成功 22 / 24 列");
    expect(html).toContain("95.8%");
  });

  it("offers the sample only while the workbench is empty", () => {
    expect(home()).toContain("用範例試試");
    expect(home()).not.toContain("返回工作台");
    const html = home([{ name: "a.csv" }, { name: "b.csv" }]);
    expect(html).toContain("工作台裡還有 2 份檔案：a.csv、b.csv");
    expect(html).toContain("返回工作台");
    expect(html).not.toContain("用範例試試");
  });
});

describe("ImportScreen", () => {
  it("names the chosen tool", () => {
    const render = (task) => renderToStaticMarkup(<ImportScreen task={task} choose={noop} />);
    expect(render("join")).toContain("加入要合併的 CSV 檔案");
    expect(render("quality")).toContain("加入 CSV，開始檢查資料品質");
  });
});
