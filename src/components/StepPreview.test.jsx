import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import StepPreview from "./StepPreview.jsx";

function mergedWith(nCols, nRows = 3) {
  const columns = Array.from({ length: nCols }, (_, i) => ({ id: `f::c${i}`, label: `c${i}`, fileId: "f", fileName: "f.csv", originalColumn: `c${i}` }));
  const previewRows = Array.from({ length: nRows }, (_, r) => Object.fromEntries(columns.map((c, i) => [c.id, `${r}-${i}`])));
  return { mergeId: 1, columns, warnings: [], total: nRows, previewRows };
}

const count = (html, re) => (html.match(re) || []).length;

describe("StepPreview column windowing", () => {
  it("renders every column for a narrow merge", () => {
    const html = renderToStaticMarkup(<StepPreview merged={mergedWith(10)} exportCsv={() => {}} />);
    expect(count(html, /<th[ >]/g)).toBe(10);
    expect(html).not.toContain("final-col-spacer");
  });

  it("mounts only a window of columns for a wide merge, with a spacer for the rest", () => {
    const html = renderToStaticMarkup(<StepPreview merged={mergedWith(300)} exportCsv={() => {}} />);
    // No layout during server rendering → viewport 0, so only the overscan window mounts.
    const headerCells = count(html, /<th[ >]/g);
    expect(headerCells).toBeLessThan(20);
    expect(html).toContain("final-col-spacer");
    expect(html).toContain(">c0<");
    expect(html).not.toContain(">c299<");
  });
});
