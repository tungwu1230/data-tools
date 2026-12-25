const columnId = (fileId, column) => `${fileId}::${column}`;

// Which columns take part in a combined key (see keyPairs below).
//   folded — ids of the other files' key columns, which lose their own column
//   groups — base key column id -> the keys folded into it
export function groupKeys(files, keyPairs) {
  const names = new Map(files.map((f) => [f.id, f.name]));
  const folded = new Set();
  const groups = new Map();
  for (const { fileId, column, baseFileId, baseColumn } of keyPairs) {
    const baseId = columnId(baseFileId, baseColumn);
    folded.add(columnId(fileId, column));
    if (!groups.has(baseId)) groups.set(baseId, []);
    groups.get(baseId).push({ fileId, fileName: names.get(fileId), column });
  }
  return { folded, groups };
}

// The columns that share one checkbox with (fileId, column): every key of its
// combined key, or just the column itself. Ticking them together keeps the
// selection in step, so splitting the keys later brings all of them back.
export function linkedColumns(keyPairs, fileId, column) {
  const pair = keyPairs.find(
    (p) =>
      (p.fileId === fileId && p.column === column) || (p.baseFileId === fileId && p.baseColumn === column),
  );
  if (!pair) return [{ fileId, column }];
  const { baseFileId, baseColumn } = pair;
  return [
    { fileId: baseFileId, column: baseColumn },
    ...keyPairs
      .filter((p) => p.baseFileId === baseFileId && p.baseColumn === baseColumn)
      .map((p) => ({ fileId: p.fileId, column: p.column })),
  ];
}

// Pure derivation of the output-column list from the selection (the single
// source of truth) plus two transient overlays the user controls in step 3:
//
//   orderPrefs   — colId[] the user has explicitly reordered. Stale-tolerant:
//                  ids for deselected columns are simply ignored, and a
//                  deselected-then-reselected column returns to its old place.
//   renameOverlay — { [colId]: label }. Absent entry ⇒ original column name.
//
// Keeping this a pure function makes it the test surface for the whole
// selection→output derivation (no React needed). useOutputColumns is a thin
// useMemo wrapper over it.
//
// keyPairs ([{ fileId, column, baseFileId, baseColumn }], one per other file)
// lists the join keys to output as one column: each other file's key is folded
// into the base file's key column, so it never appears on its own. The combined
// column is in the output when any of its keys is selected.
//
// The returned shape matches what consumers + the Dataset expect:
//   { id, fileId, fileName, column, outputName, foldedKeys? }
// foldedKeys ([{ fileId, fileName, column }]) is only on a combined key column.
export function buildOutputCols(files, selections, orderPrefs = [], renameOverlay = {}, keyPairs = []) {
  const { folded, groups } = groupKeys(files, keyPairs);
  const isSelected = (k) => !!selections[k.fileId]?.has(k.column);

  // Pass 1: selected columns in "natural" order (file order, then header order).
  const natural = [];
  for (const f of files) {
    for (const col of f.headers) {
      const id = columnId(f.id, col);
      if (folded.has(id)) continue;
      const n = { id, fileId: f.id, fileName: f.name, column: col };
      const foldedKeys = groups.get(id);
      if (foldedKeys) n.foldedKeys = foldedKeys;
      if (isSelected(n) || foldedKeys?.some(isSelected)) natural.push(n);
    }
  }

  const naturalById = new Map(natural.map((n) => [n.id, n]));
  const prefSet = new Set(orderPrefs);

  // Pass 2: resolve order. Explicitly reordered columns keep their place
  // (only those still selected); any newly selected columns append in natural
  // order. This is what makes reordering survive later selection changes.
  const orderedIds = [];
  const seen = new Set();
  for (const id of orderPrefs) {
    if (naturalById.has(id) && !seen.has(id)) {
      orderedIds.push(id);
      seen.add(id);
    }
  }
  for (const n of natural) {
    if (!seen.has(n.id)) {
      orderedIds.push(n.id);
      seen.add(n.id);
    }
  }

  // Pass 3: apply rename overlay.
  return orderedIds.map((id) => {
    const n = naturalById.get(id);
    return {
      ...n,
      outputName: Object.prototype.hasOwnProperty.call(renameOverlay, id) ? renameOverlay[id] : n.column,
    };
  });
}

// Move one item to a new index (same result as @dnd-kit/sortable's arrayMove).
// Kept here so the always-loaded hooks don't pull drag-and-drop code into the
// first bundle; the drag-and-drop UI itself (StepOutput) loads on demand.
export function arrayMove(array, from, to) {
  const next = array.slice();
  next.splice(to < 0 ? next.length + to : to, 0, next.splice(from, 1)[0]);
  return next;
}
