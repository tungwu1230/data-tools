// Thin message-passing transport around the data store (utils/dataStore.js):
// the full rows of every uploaded file, and the latest merge result, live in
// this worker. The main thread sends commands with ids and gets back small
// summaries, so parsing, merging, the quality report, CSV export and Explore
// Mode's statistics all run here without cloning whole datasets across.
//
// Protocol: request { id, type, payload } → response { id, result } or
// { id, error }. Long jobs may also post { id, progress } (0..1) first.
import { createDataStore } from "../utils/dataStore.js";
import { parseCsvText } from "../utils/csv.js";
import { decodeCsvBytes } from "../utils/encoding.js";

const store = createDataStore();

const handlers = {
  async parse({ fileId, file }, report) {
    const { text, encoding, garbled } = decodeCsvBytes(await file.arrayBuffer());
    const { headers, rows } = parseCsvText(text, report);
    return { ...store.addFile(fileId, file.name, headers, rows), encoding, garbled };
  },
  removeFile: ({ fileId }) => store.removeFile(fileId),
  suggestKeys: ({ baseFileId, otherId }) => store.suggestKeys(baseFileId, otherId),
  merge: (payload) => store.merge(payload),
  quality: ({ mergeId, fileId }) => store.quality(mergeId, fileId),
  // A Blob crosses to the main thread without copying its contents.
  exportCsv: ({ mergeId }) => new Blob(["\uFEFF" + store.csv(mergeId)], { type: "text/csv;charset=utf-8;" }),
  exportTsv: ({ mergeId }) => store.tsv(mergeId),
  suggestColumn: ({ fileId }) => store.suggestColumn(fileId),
  explore: (payload) => store.explore(payload),
};

self.onmessage = async (event) => {
  const { id, type, payload } = event.data;
  const handler = handlers[type];
  try {
    if (!handler) throw new Error(`Unknown request type: ${type}`);
    let lastReported = -1;
    const report = (progress) => {
      // throttle to whole percents so a big file doesn't flood the main thread
      const pct = Math.floor(progress * 100);
      if (pct === lastReported) return;
      lastReported = pct;
      self.postMessage({ id, progress });
    };
    const result = await handler(payload, report);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: err && err.message ? err.message : String(err) });
  }
};
