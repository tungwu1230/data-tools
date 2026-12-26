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

const SUGGEST_ROWS = 5000;

// Would this column's chart show a shape? Not for IDs (values that hardly
// repeat), nor for bars that are all the same height or mostly lumped as 其他.
function hasShape(dist, decimals) {
  const { filled, uniqueCount, isDiscrete, discreteValues, topValues, otherCount = 0 } = dist;
  // Measurements may differ on every row and still make a good histogram, but
  // whole numbers that hardly repeat are more likely IDs.
  if (isDiscrete === false) return decimals || uniqueCount <= filled * 0.95;
  const bars = discreteValues || topValues;
  return uniqueCount <= filled / 2 && otherCount <= filled / 2 && bars.some((b) => b.count !== bars[0].count);
}

// The column Explore Mode opens on when none was picked: the first one worth a
// chart, otherwise the first with some repeated values, otherwise the first
// with any value. Reads an even sample of rows, so wide files stay quick.
export function suggestExploreColumn(file) {
  if (!file) return null;
  const step = Math.max(1, Math.ceil(file.rows.length / SUGGEST_ROWS));
  const rows = step === 1 ? file.rows : file.rows.filter((_, i) => i % step === 0);
  let repeating = null;
  let filled = null;
  for (const [i, header] of file.headers.entries()) {
    const dist = buildColumnDistribution(rows, i);
    if (!dist.filled) continue;
    filled ??= header;
    if (dist.uniqueCount < 2) continue;
    const decimals = rows.some((r) => !Number.isInteger(Number(r[i] ?? 0)));
    if (hasShape(dist, decimals)) return header;
    if (dist.uniqueCount <= dist.filled * 0.9) repeating ??= header;
  }
  return repeating ?? filled ?? file.headers[0] ?? null;
}
