import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { nextId } from "../utils/ids.js";

// owns the uploaded file list and which one is the merge base.
//
// Parsing happens in the data worker (via `request` from useSharedWorker),
// which also keeps each file's full rows. The main thread's file entries are
// light: { id, name, headers, rowCount, previewRows, encoding, garbled } —
// previewRows is the first few rows for the source sheet. Anything that needs every row
// (merge, Explore Mode) asks the worker by file id.
export function useCsvFiles(request) {
  const [files, setFiles] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  // { name, index, count, progress } while a batch is being read, else null
  const [uploadStatus, setUploadStatus] = useState(null);
  const [baseFileId, setBaseFileId] = useState(null);
  const fileInputRef = useRef(null);

  const handleUpload = useCallback(async (inputFiles) => {
    const list = Array.from(inputFiles || []);
    if (list.length === 0) return;
    setLoadingFiles(true);
    const parsed = [];
    let currentId = null;
    try {
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        const id = nextId();
        currentId = id;
        setUploadStatus({ name: f.name, index: i, count: list.length, progress: 0 });
        const { headers, rowCount, previewRows, encoding, garbled } = await request("parse", { fileId: id, file: f }, {
          onProgress: (progress) => setUploadStatus({ name: f.name, index: i, count: list.length, progress }),
        });
        parsed.push({ id, name: f.name, headers, rowCount, previewRows, encoding, garbled });
      }
      setFiles((prev) => [...prev, ...parsed]);
      setBaseFileId((prev) => prev ?? parsed[0].id);
      return parsed;
    } catch (err) {
      console.error(err);
      // the batch is dropped as a whole, so free whatever the worker already kept from it
      for (const fileId of [...parsed.map((p) => p.id), currentId]) {
        if (fileId) request("removeFile", { fileId }).catch(() => {});
      }
      alert("讀取檔案時發生錯誤，請確認上傳的是標準格式的 CSV。");
    } finally {
      setLoadingFiles(false);
      setUploadStatus(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [request]);

  const removeFile = useCallback((fileId) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
    setBaseFileId((prev) => (prev === fileId ? null : prev));
    request("removeFile", { fileId }).catch((err) => console.error(err)); // frees the worker's copy
  }, [request]);

  useEffect(() => {
    if (!baseFileId && files.length > 0) setBaseFileId(files[0].id);
    if (baseFileId && !files.find((f) => f.id === baseFileId) && files.length > 0) {
      setBaseFileId(files[0].id);
    }
  }, [files]); // eslint-disable-line

  const baseFile = useMemo(() => files.find((f) => f.id === baseFileId) || null, [files, baseFileId]);
  const others = useMemo(() => files.filter((f) => f.id !== baseFileId), [files, baseFileId]);

  return { files, loadingFiles, uploadStatus, fileInputRef, handleUpload, removeFile, baseFileId, setBaseFileId, baseFile, others };
}
