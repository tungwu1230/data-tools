import { useState, useEffect, useRef } from "react";
import Papa from "papaparse";
import { datasetFromWorkerPayload } from "../utils/dataset.js";

// computes the final merged rows once the wizard reaches step 4, and drives the
// CSV export. The actual computeMerge call runs in a Web Worker, dispatched
// through the `request` function from useSharedWorker (shared with
// useDataQuality) so large merges don't block the main thread; `mergePending`
// lets Step 3 → 4 show a loading state instead of appearing to hang.
//
// The merge only depends on its inputs, not on which of steps 4/5 is showing:
// moving 4 → 5 (or 5 → 4, or 4 → 3 → 4 with nothing changed) reuses the
// previous result instead of re-sending every row to the worker and merging
// again. `lastInputsRef` remembers the inputs of the last dispatched merge.
export function useMerge(request, step, baseFile, others, outputCols, joinConfig, joinType = "left") {
  const [merged, setMerged] = useState(null);
  const [mergePending, setMergePending] = useState(false);
  const [exporting, setExporting] = useState(false);
  const requestIdRef = useRef(0);
  const lastInputsRef = useRef(null);

  const active = step >= 4;
  const joinConfigKey = JSON.stringify(joinConfig);

  useEffect(() => {
    if (!active) return;

    const last = lastInputsRef.current;
    if (
      last &&
      last.baseFile === baseFile &&
      last.others === others &&
      last.outputCols === outputCols &&
      last.joinConfigKey === joinConfigKey &&
      last.joinType === joinType
    ) {
      return; // same inputs as the merge already done (or in flight)
    }
    lastInputsRef.current = { baseFile, others, outputCols, joinConfigKey, joinType };

    const requestId = ++requestIdRef.current;
    setMergePending(true);
    setMerged(null);

    request("merge", { baseFile, others, outputCols, joinConfig, joinType })
      .then((result) => {
        if (requestId !== requestIdRef.current) return; // superseded by a newer request
        setMerged(result ? datasetFromWorkerPayload(result) : null);
        setMergePending(false);
      })
      .catch((err) => {
        // without this, a thrown computeMerge (e.g. from unexpected input) leaves
        // mergePending stuck true forever, since no response would ever arrive
        if (requestId !== requestIdRef.current) return;
        console.error("合併資料時發生錯誤：", err.message);
        lastInputsRef.current = null; // let the next visit to step 4 retry
        setMergePending(false);
      });
    // eslint-disable-next-line
  }, [active, baseFile, others, outputCols, joinConfigKey, joinType]);

  const exportCsv = () => {
    if (!merged || merged.rows.length === 0) return;
    setExporting(true);
    try {
      // Dataset.toMatrix() yields [labels, ...rows]; Papa turns the array-of-arrays into CSV.
      const csv = Papa.unparse(merged.toMatrix());
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "merged.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return { merged, mergePending, exporting, exportCsv };
}
