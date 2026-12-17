// Suggest only exact matches. Users can override each pair independently.
export function recommendKeys(base, other) {
  const names = new Set(other.headers);
  const name = base.headers.find((h) => h && names.has(h)) || "";
  return { baseKey: name, theirKey: name };
}

// Explore uses header names as identifiers, even if the output has duplicate labels.
export function analysisHeaders(columns) {
  const used = new Set();
  return columns.map(({ label }, i) => {
    const name = label || "欄位 " + (i + 1);
    let value = name,
      n = 2;
    while (used.has(value)) value = name + " (" + n++ + ")";
    used.add(value);
    return value;
  });
}
