import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CollectionsSidebar from "./CollectionsSidebar.jsx";
import ColumnSelectionSidebar from "./ColumnSelectionSidebar.jsx";
import StepOutput from "./StepOutput.jsx";
import { ColumnsPanel } from "./WorkspacePanels.jsx";

const noop = () => {};
beforeAll(() => vi.stubGlobal("localStorage", { getItem: () => null, setItem: noop }));
afterAll(() => vi.unstubAllGlobals());

// Fields with no aria-label and no <label>, by their tag. Placeholders don't count.
function unnamed(html) {
  const labelled = new Set([...html.matchAll(/<label[^>]* for="([^"]+)"/g)].map((m) => m[1]));
  const wrapped = [...html.matchAll(/<label(?![^>]* for=)[^>]*>.*?<\/label>/gs)].map((m) => m[0]).join("");
  return [...html.matchAll(/<(?:input|select|textarea)\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((tag) => !/ aria-label="[^"]+"/.test(tag))
    .filter((tag) => !labelled.has(tag.match(/ id="([^"]+)"/)?.[1]) && !wrapped.includes(tag));
}

const files = [
  { id: "f1", name: "orders.csv", headers: ["order_id", "amount"] },
  { id: "f2", name: "members.csv", headers: ["member_id"] },
];
const outputCols = files[0].headers.map((column) => ({
  id: "f1::" + column,
  fileId: "f1",
  fileName: "orders.csv",
  column,
  outputName: column,
}));
const output = {
  outputCols,
  keys: { folded: new Set(), groups: new Map() },
  linkedColumns: (fileId, column) => [{ fileId, column }],
};

describe("names for screen readers", () => {
  it("names every field in 整理欄位, and a column's name ticks its box", () => {
    const html = renderToStaticMarkup(<ColumnsPanel files={files} output={output} selection={{}} />);
    expect(unnamed(html)).toEqual([]);
    const id = html.match(/<input type="checkbox" id="([^"]+)"/)[1];
    expect(html).toMatch(new RegExp(`<label for="${id}">.*?orders\\.csv · order_id`));
    expect(html).toContain('aria-label="上移 amount"');
  });
  it("keeps the move buttons focusable at either end", () => {
    const html = renderToStaticMarkup(<ColumnsPanel files={files} output={output} selection={{}} />);
    expect(html).toContain('aria-disabled="true" aria-label="上移 order_id"');
    expect(html).toContain('aria-disabled="true" aria-label="下移 amount"');
  });
  it("names every field in 批次編輯", () => {
    const html = renderToStaticMarkup(
      <StepOutput files={files} collections={[]} {...output} selectedOutIds={new Set()} prefixVal="" suffixVal="" />,
    );
    expect(unnamed(html)).toEqual([]);
    expect(html).toContain("勾選目前顯示的所有欄位");
    expect(html).toContain('aria-label="輸出欄名 amount"');
    expect(html).toContain("按空白鍵拿起欄位");
  });
  it("names every field in the column selection and collection dialogs", () => {
    const selection = renderToStaticMarkup(
      <ColumnSelectionSidebar
        files={files}
        activeFileId="f1"
        selections={{}}
        filterMode={{}}
        visibleHeaders={(f) => f.headers}
        linkedColumns={output.linkedColumns}
        collections={[]}
      />,
    );
    expect(selection).toContain("order_id");
    expect(unnamed(selection)).toEqual([]);
    for (const createMode of ["manual", "fromData"]) {
      const form = renderToStaticMarkup(
        <CollectionsSidebar
          files={files}
          collections={[]}
          sidebarMode="create"
          createMode={createMode}
          createName=""
          setCreateName={noop}
          manualText=""
          fromDataFileId="f1"
          fromDataChecked={new Set()}
          fromDataFilterText=""
        />,
      );
      expect(unnamed(form)).toEqual([]);
    }
  });
});
