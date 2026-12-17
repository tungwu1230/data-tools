# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

This project uses pnpm (pinned via `packageManager` in `package.json`) — don't use npm or yarn, the lockfile is `pnpm-lock.yaml` only.

- `pnpm run dev` — start Vite dev server
- `pnpm run build` — production build (outputs to `dist/`)
- `pnpm run preview` — preview the production build locally
- `pnpm test` — run the Vitest test suite once
- `pnpm run test:watch` — run Vitest in watch mode

There is no linter or type checker configured in this project. The test suite (Vitest) covers the pure modules under `src/utils/` (`dataset.js`, `csv.js`, `outputColumns.js`, `dataStore.js`, …); component/hook behavior is not tested.

## What this is

A single-page CSV merge tool (`CSV 合併工作台`, UI text is in Traditional Chinese). The user uploads multiple CSVs, picks one as the "base" file, joins the others onto it by matching key columns, selects/renames/reorders output columns, and exports the merged result as a CSV. Everything runs client-side; there is no backend.

## Architecture

The whole app is one component, `CsvMergeWorkbench.jsx`, which is a 5-step wizard (`Step 1: 檔案與欄位` → `Step 2: 合併設定` → `Step 3: 輸出設定` → `Step 4: 預覽與匯出` → `Step 5: 資料品質報告`). All state lives in custom hooks under `src/hooks/`, one hook per concern, and `CsvMergeWorkbench.jsx` just wires their outputs together and passes props down to presentational components in `src/components/`. When changing behavior, find the owning hook first rather than looking in the components. `StepOutput` (which carries @dnd-kit), `StepDataQuality` and `ExploreMode` are `React.lazy` chunks, preloaded when the page goes idle; keep drag-and-drop imports out of always-loaded hooks (`arrayMove` lives in `utils/outputColumns.js` for that reason).

Hook responsibilities and how they connect (see `src/CsvMergeWorkbench.jsx` for the wiring):

- `useCsvFiles(request)` — owns the uploaded file list and which file is the merge base (`baseFile` vs `others`). Parsing happens in the data worker; main-thread file entries are light (`{ id, name, headers, rowCount, previewRows }`, no full `rows`).
- `useJoinConfig(files)` — per-non-base-file join key config (`{ theirKey, baseKey }`); prunes entries when a file is removed.
- `useCollections` — **global, persisted** named column sets ("collections"), saved via `window.storage` (see below), independent of any uploaded file.
- `useColumnSelection(files, collections)` — per-file column checkboxes plus the prefix-text/collection filter above them. The **single source of truth** for which columns appear in the output. Supports typing `$collection_name$` into the filter box to bulk-select a saved collection's columns (`utils/columns.js`). Prunes state for removed files via the shared `utils/state.js: pruneByKey`.
- `useOutputColumns(files, selections)` — a **derived view** over `selections`: the output-column list comes straight from the selection (no separate copy). Only renaming/reordering/prefix-suffix live here, as transient overlays (`renameOverlay`, `orderPrefs`) on top of the derivation. Pure derivation lives in `utils/outputColumns.js: buildOutputCols` (the test surface). Reordering survives later selection changes.
- `useMerge(request, step, baseFile, others, outputCols, joinConfig, joinType)` — asks the data worker to merge once `step >= 4` (and only again when its inputs change), and drives CSV export / TSV copy. Returns a summary `{ mergeId, columns, warnings, total, previewRows }`; the full `Dataset` (see below) stays in the worker.
- `useDataQuality(request, step, merged)` / `useExploreMode(request, files)` — ask the data worker for the Step 5 report and Explore Mode statistics by id.
- `useCollectionSidebar` — local UI-only state for the collections sidebar (list vs. create-new-collection form); calls `useCollections.createCollection` to persist.

State crosses hook boundaries only by **derivation**, never by hand-wired write-back: `useOutputColumns` reads `selections` one-way, so there is no sync code to maintain.

Merge semantics (`utils/csv.js: computeMerge`): returns a **`Dataset`** value object (`utils/dataset.js`) — the single seam between the merge engine and its consumers (preview, CSV export, TSV copy, quality report). The dataset owns an ordered `columns` list and `rows` stored as arrays in that column order; cells are addressed by **stable column id** (`${fileId}::${column}`) through `cell()` / `rowObject()` / `toMatrix()`, never by display label — so two output columns may share a label without overwriting each other (see ADR-0001, ADR-0002). Uploaded file rows are likewise arrays aligned with the file's `headers` (`parseCsvText` renames repeated headers to `name_1`, like Papa's header mode). Join type is `left` (default), `inner`, or `outer` (full outer). The base file's rows are always the output row set for left/inner; outer additionally appends unmatched rows from other files. For each `other` file, its rows are indexed into a `Map` keyed by `theirKey`; duplicate keys keep only the first row and emit a warning. Missing join config for a file leaves its columns blank in the output with a warning, rather than failing. The dataset also emits a warning when two output columns share a display label.

### The data worker

`workers/dataWorker.js` is a single Web Worker, created once by `useSharedWorker` in `CsvMergeWorkbench.jsx`, whose `request(type, payload, { onProgress })` is passed to the hooks. It holds every uploaded file's full rows and the latest merge result (`utils/dataStore.js: createDataStore`, the test surface), so whole datasets never cross to the main thread: requests carry ids (`fileId`, `mergeId`) and responses carry summaries with at most `PREVIEW_ROWS` rows. Request types: `parse`, `removeFile`, `merge`, `quality`, `exportCsv` (returns a Blob), `exportTsv`, `explore`. Only the newest merge is kept; asking for an older `mergeId` is an error. If you add a feature that needs every row, add a request type there rather than shipping rows to the main thread.

### The storage adapter

`useCollections(storage)` takes the storage adapter as an argument (threaded from `main.jsx`), so the hook is testable through its interface — no global reach. The async load/persist logic lives in `utils/collectionsStore.js: createCollectionsStore(storage)`, which is the test surface (pure-ish, no React). `main.jsx` picks the adapter: it prefers the host environment's `window.storage` if present (the app was prototyped against such a host), else falls back to `storage/localStorageAdapter.js`. The adapter contract is `get(key) → { value } | null` and `set(key, value) → true` (the collections store calls them with a `false` second arg for host-env scope compatibility; the localStorage adapter ignores it). If you touch persistence, keep the adapter contract intact and keep `main.jsx`'s "prefer host, fall back to localStorage" wiring.

### Other notes

- `styles.js` exports a single `CSS` template-literal string injected via a `<style>` tag in `CsvMergeWorkbench.jsx` — there is no CSS-in-JS library or separate stylesheet.
- IDs for files/collections/output-columns are generated by `utils/ids.js: nextId()` (a module-level counter + timestamp), not UUIDs.
- Files with `// @ts-nocheck` (`main.jsx`) are plain JS but annotated to suppress false-positive DOM typing on the `window.storage` host-env read — this is not a TypeScript project overall. (`useCollections.js` previously carried the same annotation but no longer reaches `window.storage`, so it was removed.)
