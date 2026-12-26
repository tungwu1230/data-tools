import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ColumnsPanel } from "./WorkspacePanels.jsx";

const files = [{ id: "f", name: "a.csv", headers: ["id", "x"] }];
const output = {
  outputCols: [{ id: "f::id", fileId: "f", fileName: "a.csv", column: "id", outputName: "id" }],
  keys: { folded: new Set(), groups: new Map() },
  linkedColumns: (fileId, column) => [{ fileId, column }],
};
const render = (bulkUndo) =>
  renderToStaticMarkup(<ColumnsPanel files={files} output={output} selection={{ setGroups: vi.fn(), bulkUndo }} />);

describe("ColumnsPanel bulk buttons", () => {
  it("offers undo only after a bulk change, with the number of columns", () => {
    expect(render(null)).not.toContain("復原");
    const html = render({ count: 12, checked: false, run: () => {} });
    expect(html).toContain("已取消勾選 12 欄");
    expect(html).toContain("復原");
  });
});
