import { useState, useEffect, useRef, useCallback } from "react";

// computes the merge once the wizard reaches step 4, and drives CSV export and
// TSV copy. Everything runs in the data worker (via `request` from
// useSharedWorker), which already holds every file's rows: the main thread
// sends only ids and settings, and gets back a small summary —
// { mergeId, columns, warnings, total, previewRows } — instead of the full
// merged rows. The full result stays in the worker under `mergeId` for the
// quality report and export. `mergePending` lets Step 3 → 4 show a loading state.
//
// The merge only depends on its inputs, not on which of steps 4/5 is showing:
// moving 4 → 5 (or 5 → 4, or 4 → 3 → 4 with nothing changed) reuses the
// previous result. `lastInputsRef` remembers the inputs of the last merge.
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

    request("merge", {
      baseFileId: baseFile ? baseFile.id : null,
      otherIds: others.map((f) => f.id),
      outputCols,
      joinConfig,
      joinType,
    })
      .then((summary) => {
        if (requestId !== requestIdRef.current) return; // superseded by a newer request
        setMerged(summary);
        setMergePending(false);
      })
      .catch((err) => {
        // without this, a failed merge leaves mergePending stuck true forever
        if (requestId !== requestIdRef.current) return;
        console.error("合併資料時發生錯誤：", err.message);
        lastInputsRef.current = null; // let the next visit to step 4 retry
        setMergePending(false);
      });
    // eslint-disable-next-line
  }, [active, baseFile, others, outputCols, joinConfigKey, joinType]);

  const exportCsv = useCallback(async () => {
    if (!merged || merged.total === 0) return;
    setExporting(true);
    try {
      // the worker builds the CSV (with a BOM so Excel reads UTF-8) and hands back a Blob
      const blob = await request("exportCsv", { mergeId: merged.mergeId });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "merged.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("匯出 CSV 時發生錯誤：", err.message);
      alert("匯出 CSV 時發生錯誤，請重新進入預覽步驟後再試一次。");
    } finally {
      setExporting(false);
    }
  }, [merged, request]);

  // Copies the whole merged table as TSV. The text is built in the worker; it's
  // handed to the clipboard as a pending ClipboardItem where supported, so the
  // write still counts as part of the click even though the text arrives later
  // (Safari requires that), with a plain writeText fallback.
  const copyTsv = useCallback(() => {
    if (!merged || merged.total === 0) return Promise.resolve();
    const textPromise = request("exportTsv", { mergeId: merged.mergeId });
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      const blobPromise = textPromise.then((text) => new Blob([text], { type: "text/plain" }));
      return navigator.clipboard
        .write([new ClipboardItem({ "text/plain": blobPromise })])
        .catch(() => textPromise.then((text) => navigator.clipboard.writeText(text)));
    }
    return textPromise.then((text) => navigator.clipboard.writeText(text));
  }, [merged, request]);

  return { merged, mergePending, exporting, exportCsv, copyTsv };
}
