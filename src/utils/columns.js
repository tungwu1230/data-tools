// $collection_name$ — exact syntax check, case-insensitive name lookup
export function parseCollectionSyntax(value) {
  const m = value.match(/^\$(.+)\$$/);
  if (!m) return null;
  const name = m[1].trim();
  return name || null;
}

// Which columns a bulk tick or untick would really change. `groups` holds one
// array of { fileId, column } per listed row (a combined key has several); rows
// already in the wanted state, or whose file is gone, are left out.
export function changedGroups(groups, checked, selections) {
  return groups
    .map((group) =>
      group.filter(({ fileId, column }) => selections[fileId] && selections[fileId].has(column) !== checked),
    )
    .filter((group) => group.length > 0);
}
