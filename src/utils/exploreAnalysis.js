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
// Takes full files ({ id, rows }) and the user's picks; returns plain data the
// hook turns into a view.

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
  const distA = fileA && colA ? buildColumnDistribution(fileA.rows, colA, distOptsForType(typeA)) : null;
  const distB = fileB && colB ? buildColumnDistribution(fileB.rows, colB, distOptsForType(typeB)) : null;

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
      const points = buildScatterPoints(fileA.rows, colA, colB);
      pairwise = { kind: "scatter", points, correlation: pearsonCorrelation(points), labelX: colA, labelY: colB };
    } else if (distA.inferredType !== "number" && distB.inferredType !== "number") {
      pairwise = { kind: "crosstab", table: buildCrossTab(fileA.rows, colA, colB), labelA: colA, labelB: colB };
    } else {
      const [catCol, numCol] = distA.inferredType === "number" ? [colB, colA] : [colA, colB];
      pairwise = { kind: "grouped", groups: buildGroupedNumericStats(fileA.rows, catCol, numCol), catLabel: catCol, numLabel: numCol };
    }
  }

  return { distA, distB, comparing, sameFile, bothDiscreteNumeric, distCompare, pairwise };
}
