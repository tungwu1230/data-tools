import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CollectionsSidebar from "./CollectionsSidebar.jsx";

const files = [
  { id: "f1", name: "orders.csv", headers: ["order_id"] },
  { id: "f2", name: "members.csv", headers: ["member_id", "city"] },
];
const noop = () => {};

// the sidebar reads its saved width while rendering
beforeAll(() => vi.stubGlobal("localStorage", { getItem: () => null, setItem: noop }));
afterAll(() => vi.unstubAllGlobals());

describe("CollectionsSidebar", () => {
  it("offers source files by id and lists the chosen file's columns", () => {
    const html = renderToStaticMarkup(
      <CollectionsSidebar
        files={files}
        collections={[]}
        collectionsLoaded
        sidebarMode="create"
        createMode="fromData"
        createName=""
        setCreateName={noop}
        fromDataFileId="f2"
        changeFromDataFile={noop}
        fromDataChecked={new Set()}
        fromDataFilterText=""
        setFromDataFilterText={noop}
      />,
    );
    expect(html).toContain('value="f2"');
    expect(html).not.toContain('value="members.csv"');
    expect(html).toContain("member_id");
    expect(html).not.toContain("沒有符合的欄位");
  });
});
