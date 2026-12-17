// Hot-loop helpers. analyzeDataQuality visits every cell of the merged result
// (4M cells at 200k rows × 20 columns), so each avoids an allocation or a regex
// where a cheap character check settles the answer.

// String.prototype.trim also strips non-ASCII spaces (NBSP, ideographic
// space, …); catch those at either end so results match trim() exactly.
const UNICODE_SPACE = /^[\s\uFEFF\xA0]|[\s\uFEFF\xA0]$/;
function hasUnicodeSpaceEnds(s) {
  const a = s.charCodeAt(0);
  const b = s.charCodeAt(s.length - 1);
  return (a > 127 || b > 127) && UNICODE_SPACE.test(s);
}

// Case-insensitive "true" / "false". Only called for 4–5 character values,
// so the lower-cased copy is never made for ordinary text.
function isBooleanWord(s) {
  const lower = s.toLowerCase();
  return lower === "true" || lower === "false";
}

// Same test as /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/, with a cheap pre-check so
// ordinary text never reaches the regex.
const DATE_PREFIX = /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/;
function looksLikeDate(s) {
  if (s.length < 8) return false;
  const c0 = s.charCodeAt(0);
  const c4 = s.charCodeAt(4);
  if (c0 < 48 || c0 > 57) return false;
  if (c4 !== 45 && c4 !== 47 && c4 !== 46) return false; // - / .
  return DATE_PREFIX.test(s);
}

// The k most frequent [value, count] pairs in one pass, instead of sorting
// every distinct value (up to one per row). `slots` maps value → index into
// `counts`, in first-seen order, so ties keep first-seen order like a stable sort.
function topEntries(slots, counts, k) {
  const top = [];
  for (const [value, slot] of slots) {
    const count = counts[slot];
    if (top.length === k && count <= top[k - 1][1]) continue;
    let pos = top.length;
    while (pos > 0 && top[pos - 1][1] < count) pos--;
    top.splice(pos, 0, [value, count]);
    if (top.length > k) top.pop();
  }
  return top;
}

// Consumes a Dataset (see utils/dataset.js). The dataset's columns already carry
// their fileName, so this no longer needs a separate file registry.
export function analyzeDataQuality(dataset) {
  if (!dataset || !dataset.columns || dataset.columns.length === 0 || !dataset.rows || dataset.rows.length === 0) {
    return {
      totalRows: 0,
      totalCols: 0,
      totalCells: 0,
      totalFilledCells: 0,
      overallCompleteness: 0,
      colStats: [],
    };
  }

  const totalRows = dataset.rows.length;
  const totalCols = dataset.columns.length;
  const totalCells = totalRows * totalCols;
  let totalFilledCells = 0;

  // Rows are arrays aligned with dataset.columns (see utils/dataset.js).
  const rows = dataset.rows;
  const colStats = dataset.columns.map((col, colIdx) => {
    const fileName = col.fileName || "未知檔案";

    let filledCount = 0;
    const valMap = new Map(); // distinct value → index into counts
    const counts = [];
    const typeCounts = { number: 0, date: 0, boolean: 0, text: 0 };
    let numSum = 0;
    let numMin = Infinity;
    let numMax = -Infinity;

    for (let i = 0; i < totalRows; i++) {
      const rawVal = rows[i][colIdx];
      if (rawVal === undefined || rawVal === null) continue;
      // Merged cells are almost always strings already; only trim when an end
      // actually has whitespace (trim() allocates otherwise-identical copies).
      let valStr = typeof rawVal === "string" ? rawVal : String(rawVal);
      if (valStr.length > 0 && (valStr.charCodeAt(0) <= 32 || valStr.charCodeAt(valStr.length - 1) <= 32 || hasUnicodeSpaceEnds(valStr))) {
        valStr = valStr.trim();
      }
      if (valStr === "") continue;

      filledCount++;
      // One Map lookup per repeated value (value → slot in `counts`) instead
      // of a get() plus a set() for every cell.
      const slot = valMap.get(valStr);
      if (slot === undefined) {
        valMap.set(valStr, counts.length);
        counts.push(1);
      } else {
        counts[slot]++;
      }

      // Type checking — each value is classified by exactly one branch;
      // cheaper checks run first and short-circuit the pricier ones (regex + Date.parse).
      const num = Number(valStr);
      if (!isNaN(num)) {
        typeCounts.number++;
        numSum += num;
        if (num < numMin) numMin = num;
        if (num > numMax) numMax = num;
      } else if ((valStr.length === 4 || valStr.length === 5) && isBooleanWord(valStr)) {
        typeCounts.boolean++;
      } else if (looksLikeDate(valStr) && !isNaN(Date.parse(valStr))) {
        typeCounts.date++;
      } else {
        typeCounts.text++;
      }
    }

    totalFilledCells += filledCount;
    const emptyCount = totalRows - filledCount;
    const completenessPct = totalRows > 0 ? Number(((filledCount / totalRows) * 100).toFixed(1)) : 0;
    const uniqueCount = valMap.size;

    // Infer dominant data type
    let inferredType = "text";
    if (filledCount > 0) {
      if (typeCounts.number / filledCount >= 0.8) inferredType = "number";
      else if (typeCounts.boolean / filledCount >= 0.8) inferredType = "boolean";
      else if (typeCounts.date / filledCount >= 0.8) inferredType = "date";
    }

    // Generate summary details
    let summary = {};
    if (inferredType === "number" && typeCounts.number > 0) {
      summary = {
        min: numMin === Infinity ? 0 : numMin,
        max: numMax === -Infinity ? 0 : numMax,
        avg: (numSum / typeCounts.number).toFixed(2),
      };
    }

    // Top 3 frequent values (ties keep first-seen order, like a stable sort)
    const sortedValues = topEntries(valMap, counts, 3).map(([val, count]) => ({
      value: val,
      count,
      pct: ((count / totalRows) * 100).toFixed(1),
    }));

    summary.topValues = sortedValues;

    return {
      id: col.id,
      outputName: col.label,
      originalColumn: col.originalColumn,
      fileId: col.fileId,
      fileName,
      filledCount,
      emptyCount,
      completenessPct,
      uniqueCount,
      inferredType,
      summary,
    };
  });

  const overallCompleteness = totalCells > 0 ? Number(((totalFilledCells / totalCells) * 100).toFixed(1)) : 0;

  return {
    totalRows,
    totalCols,
    totalCells,
    totalFilledCells,
    overallCompleteness,
    colStats,
  };
}
