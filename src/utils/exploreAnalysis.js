import {
  buildColumnDistribution,
  buildScatterPoints,
  buildCrossTab,
  buildGroupedNumericStats,
  buildMarginalComparison,
  pearsonCorrelation,
} from "./distribution.js";

// Explore Mode's number crunching, moved out of useExploreMode so it can run in
// the data worker next to the raw rows (the main thread only keeps a preview).
// Takes full files ({ id, headers, rows }) and the user's picks; returns plain
// data the hook turns into a view. File rows are arrays aligned with headers
// (see parseCsvText), so columns are read by index; the distribution helpers
// only do `row[column]`, which works with an index as well as with a name.

// "auto" defers to buildColumnDistribution's own heuristics (both the number/text
// split and the discrete/continuous split); "discrete"/"continuous" force the
// column to number and additionally force per-value bars vs. a binned histogram;
// "text" forces it to categorical.
export function distOptsForType(type) {
  if (type === "discrete") return { forcedType: "number", forcedDiscrete: true };
  if (type === "continuous") return { forcedType: "number", forcedDiscrete: false };
  if (type === "text") return { forcedType: "text", forcedDiscrete: null };
  return { forcedType: null, forcedDiscrete: null };
}

export function computeExploreAnalysis({ fileA, colA, typeA = "auto", fileB = null, colB = null, typeB = "auto" }) {
  const idxA = fileA && colA ? fileA.headers.indexOf(colA) : -1;
  const idxB = fileB && colB ? fileB.headers.indexOf(colB) : -1;
  // `column` on the result keeps the header name, not the index used to read it.
  const distA = fileA && colA ? { ...buildColumnDistribution(fileA.rows, idxA, distOptsForType(typeA)), column: colA } : null;
  const distB = fileB && colB ? { ...buildColumnDistribution(fileB.rows, idxB, distOptsForType(typeB)), column: colB } : null;

  const comparing = !!(fileB && colB && distA && distB);
  const sameFile = comparing && fileA.id === fileB.id;

  // Two low-cardinality numeric columns (ratings, small integer codes) are
  // near-categorical — a scatter plot of e.g. two 1~4 columns is unreadable.
  // Compare their per-value tallies as a grouped bar chart instead. This is a
  // marginal comparison (each side's own counts), so it needs no row
  // alignment and works whether A and B come from the same file or not.
  const bothDiscreteNumeric = !!(
    comparing &&
    distA.inferredType === "number" &&
    distB.inferredType === "number" &&
    distA.isDiscrete &&
    distB.isDiscrete
  );
  const distCompare = bothDiscreteNumeric ? buildMarginalComparison(distA, distB) : null;

  // Only same-file pairs are row-aligned, so only they get a true pairwise view
  // (scatter / crosstab / grouped stats). Cross-file pairs fall back to a
  // side-by-side shape comparison, rendered directly from distA/distB.
  let pairwise = null;
  if (sameFile && !bothDiscreteNumeric) {
    if (distA.inferredType === "number" && distB.inferredType === "number") {
      const points = buildScatterPoints(fileA.rows, idxA, idxB);
      pairwise = { kind: "scatter", points, correlation: pearsonCorrelation(points), labelX: colA, labelY: colB };
    } else if (distA.inferredType !== "number" && distB.inferredType !== "number") {
      pairwise = { kind: "crosstab", table: buildCrossTab(fileA.rows, idxA, idxB), labelA: colA, labelB: colB };
    } else {
      const [catCol, numCol] = distA.inferredType === "number" ? [colB, colA] : [colA, colB];
      const [catIdx, numIdx] = distA.inferredType === "number" ? [idxB, idxA] : [idxA, idxB];
      pairwise = { kind: "grouped", groups: buildGroupedNumericStats(fileA.rows, catIdx, numIdx), catLabel: catCol, numLabel: numCol };
    }
  }

  return { distA, distB, comparing, sameFile, bothDiscreteNumeric, distCompare, pairwise };
}
