import { useEffect, useMemo, useState } from "react";
import { recommendKeys } from "../utils/workspace.js";

const UNSET = { baseKey: "", theirKey: "" };

// Join keys per secondary file: the user's own choice, else the data worker's
// suggestion (utils/joinKeys.js), else unset until that suggestion arrives.
export function useJoinConfig(request, base, others) {
  const [joinType, setJoinType] = useState("left");
  const [suggestions, setSuggestions] = useState({});
  const [overrides, setOverrides] = useState({});
  const [approved, setApproved] = useState(null);
  const [combineKeys, setCombineKeys] = useState(true);

  useEffect(() => {
    if (!base) return;
    let current = true;
    for (const f of others) {
      if (suggestions[base.id]?.[f.id]) continue;
      request("suggestKeys", { baseFileId: base.id, otherId: f.id })
        .catch((err) => {
          console.error(err);
          return recommendKeys(base, f); // names only
        })
        .then((keys) => {
          if (!current) return;
          setSuggestions((prev) => ({ ...prev, [base.id]: { ...prev[base.id], [f.id]: keys } }));
        });
    }
    return () => {
      current = false;
    };
  }, [request, base, others]); // eslint-disable-line

  const joinConfig = useMemo(
    () =>
      Object.fromEntries(
        base
          ? others.map((f) => [f.id, overrides[base.id]?.[f.id] ?? suggestions[base.id]?.[f.id] ?? UNSET])
          : [],
      ),
    [base, others, overrides, suggestions],
  );
  const suggesting =
    !!base && others.some((f) => !overrides[base.id]?.[f.id] && !suggestions[base.id]?.[f.id]);
  const ready = !!base && others.every((f) => joinConfig[f.id].baseKey && joinConfig[f.id].theirKey);
  // Keys to output as one column (utils/outputColumns.js). Matching is exact, so
  // the values only differ where one side has no row. This changes the output
  // columns, not the match, so it is not part of the approved signature.
  const keyPairs = useMemo(
    () =>
      combineKeys && base
        ? others
            .map((f) => ({
              fileId: f.id,
              column: joinConfig[f.id].theirKey,
              baseFileId: base.id,
              baseColumn: joinConfig[f.id].baseKey,
            }))
            .filter((p) => p.column && p.baseColumn)
        : [],
    [combineKeys, base, others, joinConfig],
  );
  const signature = JSON.stringify([base?.id, joinConfig, joinType]);
  function changeKey(id, key, value) {
    setOverrides((prev) => ({
      ...prev,
      [base.id]: { ...prev[base.id], [id]: { ...joinConfig[id], [key]: value } },
    }));
  }
  return {
    joinType,
    setJoinType,
    joinConfig,
    changeKey,
    combineKeys,
    setCombineKeys,
    keyPairs,
    ready,
    suggesting,
    confirmed: others.length === 0 || approved === signature,
    confirm: () => setApproved(signature),
  };
}
