import { useState, useEffect, useMemo, useCallback } from "react";

// Bind each result to its inputs so a changed key or selection invalidates
// preview, report and export synchronously, even before the next effect.
export function useMerge(request, active, baseFile, others, outputCols, joinConfig, joinType) {
  const [exporting, setExporting] = useState(false);
  const [response, setResponse] = useState(null);
  const inputs = useMemo(
    () =>
      active
        ? {
            baseFileId: baseFile.id,
            otherIds: others.map((f) => f.id),
            outputCols,
            joinConfig,
            joinType,
          }
        : null,
    [active, baseFile, others, outputCols, joinConfig, joinType],
  );

  useEffect(() => {
    if (!inputs) return;
    let current = true;
    // Coalesce rapid edits before scheduling a full worker merge.
    const timer = setTimeout(() => {
      request("merge", inputs).then(
        (merged) => {
          if (current) setResponse({ inputs, merged });
        },
        (error) => {
          if (current) setResponse({ inputs, error });
        },
      );
    }, 100);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [inputs, request]);

  const fresh = inputs && response?.inputs === inputs;
  const merged = fresh ? response.merged : null;
  const mergePending = !!inputs && !fresh;
  const mergeError = fresh ? response.error : null;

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
      alert("匯出 CSV 時發生錯誤，請檢查輸出結果後再試一次。");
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

  return { merged, mergePending, mergeError, exporting, exportCsv, copyTsv };
}
