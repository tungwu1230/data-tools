import { useRef, useEffect, useCallback } from "react";

let nextRequestId = 0;

// Lazily creates the single data Worker (src/workers/dataWorker.js) and
// exposes a request(type, payload, { onProgress }) -> Promise interface,
// routing responses by request id instead of by a single onmessage handler —
// so several callers (useCsvFiles, useMerge, useDataQuality, useExploreMode)
// can share one worker without one's response handler clobbering another's,
// even with several requests in flight at once.
//
// The worker holds the uploaded files' full rows, so there must be exactly one
// per workbench: create this hook once (in CsvMergeWorkbench) and pass
// `request` down.
export function useSharedWorker() {
  const workerRef = useRef(null);
  const pendingRef = useRef(new Map()); // id -> { resolve, reject, onProgress }

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      pendingRef.current.clear();
    };
  }, []);

  const request = useCallback((type, payload, { onProgress } = {}) => {
    if (!workerRef.current) {
      const worker = new Worker(new URL("../workers/dataWorker.js", import.meta.url), { type: "module" });
      worker.onmessage = (event) => {
        const { id, progress, result, error } = event.data;
        const pending = pendingRef.current.get(id);
        if (!pending) return; // superseded — its caller already stopped waiting
        if (progress !== undefined) {
          pending.onProgress?.(progress);
          return;
        }
        pendingRef.current.delete(id);
        if (error !== undefined) pending.reject(new Error(error));
        else pending.resolve(result);
      };
      worker.onerror = (err) => {
        // onerror isn't tied to one request id — reject everything in flight
        // so none of them hang forever waiting for a response that won't come
        for (const { reject } of pendingRef.current.values()) reject(err);
        pendingRef.current.clear();
      };
      workerRef.current = worker;
    }
    const id = ++nextRequestId;
    return new Promise((resolve, reject) => {
      pendingRef.current.set(id, { resolve, reject, onProgress });
      workerRef.current.postMessage({ id, type, payload });
    });
  }, []);

  return request;
}
