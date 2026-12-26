import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ImportFailures from "./ImportFailures.jsx";

const render = (props) =>
  renderToStaticMarkup(<ImportFailures added={0} kept={0} retry={() => {}} close={() => {}} {...props} />);

describe("ImportFailures", () => {
  it("names each failed file with its reason and says the rest were imported", () => {
    const html = render({
      added: 2,
      failed: [
        { name: "book.xlsx", reason: "type" },
        { name: "broken.csv", reason: "read" },
      ],
    });
    expect(html).toContain("book.xlsx");
    expect(html).toContain("不是 CSV 檔案");
    expect(html).toContain("broken.csv");
    expect(html).toContain("無法讀取");
    expect(html).toContain("其他 2 份檔案已匯入");
  });

  it("only mentions existing work when nothing was added to it", () => {
    const failed = [{ name: "broken.csv", reason: "read" }];
    expect(render({ failed, kept: 1 })).toContain("工作台原有的檔案和設定都還在");
    const first = render({ failed });
    expect(first).not.toContain("工作台原有");
    expect(first).not.toContain("不是 CSV 檔案");
  });
});
