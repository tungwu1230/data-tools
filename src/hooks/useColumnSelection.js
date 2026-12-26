import { useState, useEffect, useCallback } from "react";
import { changedGroups, parseCollectionSyntax } from "../utils/columns.js";
import { pruneByKey } from "../utils/state.js";

// per-file column checkboxes + the prefix/collection filter above them
export function useColumnSelection(files, collections) {
  const [selections, setSelections] = useState({});
  const [filterMode, setFilterMode] = useState({});

  // drop selection/filter state for files that no longer exist
  useEffect(() => {
    const validIds = new Set(files.map((f) => f.id));
    setSelections((prev) => {
      const next = { ...pruneByKey(prev, validIds) };
      for (const file of files) next[file.id] ??= new Set(file.headers);
      return next;
    });
    setFilterMode((prev) => pruneByKey(prev, validIds));
  }, [files]);

  // if a collection currently applied as a filter gets deleted, fall back to plain text
  useEffect(() => {
    setFilterMode((prev) => {
      let changed = false;
      const next = { ...prev };
      Object.keys(next).forEach((fid) => {
        const fm = next[fid];
        if (fm?.mode === "collection" && !collections.some((c) => c.id === fm.collectionId)) {
          next[fid] = { mode: "text", text: "", collectionId: null };
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [collections]);

  // set several columns at once, possibly in different files
  const setColumns = useCallback((columns, checked) => {
    setSelections((prev) => {
      const next = { ...prev };
      for (const { fileId, column } of columns) {
        const set = new Set(next[fileId] || []);
        if (checked) set.add(column); else set.delete(column);
        next[fileId] = set;
      }
      return next;
    });
  }, []);

  const visibleHeaders = useCallback((file) => {
    const fm = filterMode[file.id] || { mode: "text", text: "" };
    if (fm.mode === "collection") {
      const c = collections.find((c) => c.id === fm.collectionId);
      if (!c) return file.headers;
      return file.headers.filter((h) => c.columns.includes(h));
    }
    const t = (fm.text || "").trim().toLowerCase();
    if (!t) return file.headers;
    return file.headers.filter((h) => h.toLowerCase().startsWith(t));
  }, [filterMode, collections]);

  // handles both plain prefix search and $collection_name$ syntax
  const updateFilter = useCallback((fileId, rawValue) => {
    const parsedName = parseCollectionSyntax(rawValue);
    if (parsedName) {
      const col = collections.find((c) => c.name.toLowerCase() === parsedName.toLowerCase());
      if (col) {
        setFilterMode((prev) => ({ ...prev, [fileId]: { mode: "collection", text: rawValue, collectionId: col.id } }));
        const file = files.find((f) => f.id === fileId);
        if (file) {
          const matchedCols = file.headers.filter((h) => col.columns.includes(h));
          setSelections((prev) => {
            const set = new Set(prev[fileId] || []);
            matchedCols.forEach((c) => set.add(c));
            return { ...prev, [fileId]: set };
          });
        }
        return;
      }
    }
    setFilterMode((prev) => ({ ...prev, [fileId]: { mode: "text", text: rawValue, collectionId: null } }));
  }, [collections, files]);

  const clearFilter = useCallback((fileId) => setFilterMode((prev) => ({ ...prev, [fileId]: { mode: "text", text: "", collectionId: null } })), []);

  const selectAllVisible = useCallback((file) => {
    const vis = visibleHeaders(file);
    setSelections((prev) => {
      const set = new Set(prev[file.id] || []);
      vis.forEach((h) => set.add(h));
      return { ...prev, [file.id]: set };
    });
  }, [visibleHeaders]);
  const clearVisible = useCallback((file) => {
    const vis = new Set(visibleHeaders(file));
    setSelections((prev) => {
      const set = new Set(prev[file.id] || []);
      vis.forEach((h) => set.delete(h));
      return { ...prev, [file.id]: set };
    });
  }, [visibleHeaders]);

  // Tick or untick many rows at once, remembering exactly what changed so it can
  // be undone. Undo is itself a bulk change, so undoing twice brings it back.
  const [lastBulk, setLastBulk] = useState(null); // { groups, checked }
  const setGroups = (groups, checked) => {
    const changed = changedGroups(groups, checked, selections);
    if (changed.length === 0) return;
    setColumns(changed.flat(), checked);
    setLastBulk({ groups: changed, checked });
  };
  const canUndo = !!lastBulk && changedGroups(lastBulk.groups, !lastBulk.checked, selections).length > 0;
  const bulkUndo = canUndo
    ? {
        count: lastBulk.groups.length,
        checked: lastBulk.checked,
        run: () => setGroups(lastBulk.groups, !lastBulk.checked),
      }
    : null;

  return {
    setGroups, bulkUndo, selections, filterMode, setColumns, visibleHeaders,
    updateFilter, clearFilter, selectAllVisible, clearVisible,
  };
}
