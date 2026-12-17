import { useState, useEffect, useRef } from "react";

// Parallel in responsibility to useMerge: dispatches analyzeDataQuality to the
// shared Worker (via the `request` function from useSharedWorker) once the
// merged Dataset is available, so Step 5's report doesn't block the main
// thread on large datasets. `qualityPending` lets StepDataQuality show a
// loading state instead of appearing to hang.
//
// `merged` is useMerge's summary; the rows themselves stay in the worker.
// The report is a pure function of the merged Dataset, so leaving step 5 and
// coming back with the same Dataset reuses the previous report instead of
// re-sending every row to the worker. `lastMergedRef` remembers which Dataset
// the current (or in-flight) report belongs to.
export function useDataQuality(request, step, merged) {
  const [qualityData, setQualityData] = useState(null);
  const [qualityPending, setQualityPending] = useState(false);
  const requestIdRef = useRef(0);
  const lastMergedRef = useRef(null);

  useEffect(() => {
    // total === 0 is a legitimate result (e.g. an inner join with no
    // matches) — analyzeDataQuality handles that gracefully, so only bail
    // out when there's genuinely nothing to analyze yet.
    if (!merged) {
      requestIdRef.current++; // invalidate any in-flight request's response
      lastMergedRef.current = null;
      setQualityData(null);
      setQualityPending(false);
      return;
    }
    if (step < 5) return;
    if (lastMergedRef.current === merged) return; // report already done (or in flight)
    lastMergedRef.current = merged;

    const requestId = ++requestIdRef.current;
    setQualityPending(true);
    setQualityData(null);

    // the merged rows already live in the worker; refer to them by id
    request("quality", { mergeId: merged.mergeId })
      .then((result) => {
        if (requestId !== requestIdRef.current) return; // superseded by a newer request
        setQualityData(result);
        setQualityPending(false);
      })
      .catch((err) => {
        if (requestId !== requestIdRef.current) return;
        console.error("計算資料品質報告時發生錯誤：", err.message);
        lastMergedRef.current = null; // let the next visit to step 5 retry
        setQualityPending(false);
      });
  }, [step, merged]);

  return { qualityData, qualityPending };
}
