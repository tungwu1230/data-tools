import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { importFiles } from "../utils/importFiles.js";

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

  // Adds every file that can be read and resolves to { added, failed } (see importFiles).
  const handleUpload = useCallback(async (inputFiles) => {
    setLoadingFiles(true);
    try {
      const { added, failed } = await importFiles(request, inputFiles, setUploadStatus);
      if (added.length > 0) {
        setFiles((prev) => [...prev, ...added]);
        setBaseFileId((prev) => prev ?? added[0].id);
      }
      return { added, failed };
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
