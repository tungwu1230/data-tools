import { useState, useMemo, useEffect, useRef } from "react";

// Analyze a source or a worker-backed result without transferring its full rows.
export function useExploreMode(request, files, initialFileId = null, initialColumn = null) {
  const [fileAId, setFileAId] = useState(initialFileId);
  const [colA, setColA] = useState(initialColumn);
  const [typeA, setTypeA] = useState("auto");
  const [fileBId, setFileBId] = useState(null);
  const [colB, setColB] = useState(null);
  const [typeB, setTypeB] = useState("auto");
  const [analysis, setAnalysis] = useState(null);
  const [pending, setPending] = useState(false);
  const [suggesting, setSuggesting] = useState(!initialColumn);
  const requestIdRef = useRef(0);

  // self-heal file selection when the file list changes, same pattern as useCsvFiles.baseFileId
  useEffect(() => {
    if (!fileAId && files.length > 0) setFileAId(files[0].id);
    if (fileAId && !files.find((f) => f.id === fileAId)) {
      setFileAId(files.length > 0 ? files[0].id : null);
      setColA(null);
    }
    if (fileBId && !files.find((f) => f.id === fileBId)) {
      setFileBId(null);
      setColB(null);
    }
  }, [files]); // eslint-disable-line

  const fileA = useMemo(() => files.find((f) => f.id === fileAId) || null, [files, fileAId]);
  const fileB = useMemo(() => files.find((f) => f.id === fileBId) || null, [files, fileBId]);

  useEffect(() => {
    if (colA && fileA && !fileA.headers.includes(colA)) setColA(null);
  }, [fileA]); // eslint-disable-line
  useEffect(() => {
    if (colB && fileB && !fileB.headers.includes(colB)) setColB(null);
  }, [fileB]); // eslint-disable-line

  // Opened (or switched to a file) without a column: start on one whose chart
  // says something, rather than on an ID column that is usually first.
  useEffect(() => {
    if (!fileA || fileA.headers.includes(colA)) return setSuggesting(false);
    let stale = false;
    setSuggesting(true);
    request("suggestColumn", { fileId: fileA.id })
      .then((column) => !stale && setColA((picked) => picked ?? column))
      .catch((err) => console.error("挑選預設欄位時發生錯誤：", err.message))
      .finally(() => !stale && setSuggesting(false));
    return () => {
      stale = true;
    };
  }, [fileAId]); // eslint-disable-line

  // a fresh column pick shouldn't silently inherit the previous column's type override
  useEffect(() => setTypeA("auto"), [colA]);
  useEffect(() => setTypeB("auto"), [colB]);

  // Only ask once the picks are consistent with the file list (the self-heal
  // effects above may still be clearing a stale column).
  const colAValid = !!(fileA && colA && fileA.headers.includes(colA));
  const colBValid = !!(fileB && colB && fileB.headers.includes(colB));

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    if (!colAValid) {
      setAnalysis(null);
      setPending(false);
      return;
    }
    setPending(true);
    setAnalysis(null);
    request("explore", {
      fileAId: fileA.id,
      colA,
      typeA,
      fileBId: colBValid ? fileB.id : null,
      colB: colBValid ? colB : null,
      typeB,
    })
      .then((result) => {
        if (requestId !== requestIdRef.current) return; // superseded by newer picks
        setAnalysis(result);
        setPending(false);
      })
      .catch((err) => {
        if (requestId !== requestIdRef.current) return;
        console.error("計算欄位分佈時發生錯誤：", err.message);
        setPending(false);
      });
    // eslint-disable-next-line
  }, [request, colAValid, colBValid, fileA, colA, typeA, fileB, colB, typeB]);

  // Single discriminated result for "what should the results area show" —
  // collapses the comparing/sameFile/bothDiscreteNumeric/pairwise combination
  // into one tag the component can switch on.
  const view = useMemo(() => {
    if (!colAValid) return { kind: suggesting ? "loading" : "empty" };
    if (pending || !analysis) return { kind: "loading" };
    const { distA, distB, comparing, sameFile, bothDiscreteNumeric, distCompare, pairwise } = analysis;
    if (!distA) return { kind: "empty" };
    if (!comparing) return { kind: "single", dist: distA };

    const labelA = `${fileA.name} · ${colA}`;
    const labelB = `${fileB.name} · ${colB}`;

    if (bothDiscreteNumeric) return { kind: "discreteCompare", data: distCompare, labelA, labelB };
    if (sameFile) return pairwise ? { kind: "pairwise", pairwise } : { kind: "empty" };
    return distB ? { kind: "sideBySide", distA, distB, labelA, labelB } : { kind: "empty" };
  }, [colAValid, suggesting, pending, analysis, fileA, fileB, colA, colB]);

  const clearCompare = () => {
    setFileBId(null);
    setColB(null);
  };

  return {
    files,
    fileA, fileAId, setFileAId, colA, setColA, typeA, setTypeA,
    fileB, fileBId, setFileBId, colB, setColB, typeB, setTypeB,
    view,
    clearCompare,
  };
}
