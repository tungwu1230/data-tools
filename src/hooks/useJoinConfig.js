import { useMemo, useState } from "react";
import { recommendKeys } from "../utils/workspace.js";

export function useJoinConfig(base, others) {
  const [joinType, setJoinType] = useState("left");
  const [overrides, setOverrides] = useState({});
  const [approved, setApproved] = useState(null);
  const joinConfig = useMemo(
    () =>
      Object.fromEntries(
        base ? others.map((f) => [f.id, overrides[base.id]?.[f.id] ?? recommendKeys(base, f)]) : [],
      ),
    [base, others, overrides],
  );
  const ready = !!base && others.every((f) => joinConfig[f.id].baseKey && joinConfig[f.id].theirKey);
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
    ready,
    confirmed: others.length === 0 || approved === signature,
    confirm: () => setApproved(signature),
  };
}
