// Suggests which columns to join two files on, from their contents as well as
// their names. Runs in the data worker, where the full rows live.

const SAMPLE_ROWS = 1000;
// A differently named pair is only suggested when it is clearly a key.
const OTHER_NAME_MIN_RATE = 0.5;
const OTHER_NAME_MIN_UNIQUE = 0.9;

const NONE = { baseKey: "", theirKey: "" };

// Up to SAMPLE_ROWS rows, spread evenly over the file.
function sample(rows) {
  if (rows.length <= SAMPLE_ROWS) return rows;
  const step = rows.length / SAMPLE_ROWS;
  return Array.from({ length: SAMPLE_ROWS }, (_, i) => rows[Math.floor(i * step)]);
}

const isEmpty = (v) => v === undefined || v === "";

// Short plain numbers (1, 2, 30) coincide between unrelated columns, so they
// are not evidence that two differently named columns hold the same key.
const isDistinctive = (v) => v.length >= 5 || /\D/.test(v);

// base / other: { headers, rows } with array rows aligned to headers.
// Same-named columns are ranked by how many base rows find a match, preferring
// columns whose values rarely repeat in the other file (an id over a city).
// When none of them matches anything, a differently named pair is used only if
// it matches strongly; otherwise nothing is suggested and the user picks.
export function suggestKeys(base, other) {
  const baseRows = sample(base.rows);
  if (baseRows.length === 0 || other.rows.length === 0) {
    const name = base.headers.find((h) => h && other.headers.includes(h)) || "";
    return { baseKey: name, theirKey: name };
  }

  // value → [base column index, number of sampled rows holding it, …]
  const wanted = new Map();
  base.headers.forEach((_, b) => {
    const counts = new Map();
    for (const row of baseRows) {
      if (!isEmpty(row[b])) counts.set(row[b], (counts.get(row[b]) || 0) + 1);
    }
    for (const [value, count] of counts) {
      if (!wanted.has(value)) wanted.set(value, []);
      wanted.get(value).push(b, count);
    }
  });

  const otherSample = sample(other.rows);
  let best = null;
  let bestOther = null;
  other.headers.forEach((theirKey, o) => {
    const seen = new Set(); // values of this column already counted
    const matched = new Array(base.headers.length).fill(0);
    const distinctive = new Array(base.headers.length).fill(0);
    for (const row of other.rows) {
      const value = row[o];
      if (isEmpty(value) || seen.has(value)) continue;
      const hits = wanted.get(value);
      if (!hits) continue;
      seen.add(value);
      for (let i = 0; i < hits.length; i += 2) {
        matched[hits[i]] += hits[i + 1];
        if (isDistinctive(value)) distinctive[hits[i]] += hits[i + 1];
      }
    }

    const filled = otherSample.map((r) => r[o]).filter((v) => !isEmpty(v));
    const unique = filled.length ? new Set(filled).size / filled.length : 0;
    base.headers.forEach((baseKey, b) => {
      if (!baseKey || !theirKey || !matched[b]) return;
      const rate = matched[b] / baseRows.length;
      const candidate = { baseKey, theirKey, b, score: rate * (0.5 + 0.5 * unique) };
      const beats = (c) => !c || candidate.score > c.score || (candidate.score === c.score && b < c.b);
      if (baseKey === theirKey) {
        if (beats(best)) best = candidate;
      } else if (
        distinctive[b] / baseRows.length >= OTHER_NAME_MIN_RATE &&
        unique >= OTHER_NAME_MIN_UNIQUE &&
        beats(bestOther)
      ) {
        bestOther = candidate;
      }
    });
  });

  const pick = best || bestOther;
  return pick ? { baseKey: pick.baseKey, theirKey: pick.theirKey } : NONE;
}
