# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

This project uses pnpm (pinned via `packageManager` in `package.json`) — don't use npm or yarn, the lockfile is `pnpm-lock.yaml` only.

- `pnpm run dev` — start Vite dev server
- `pnpm run build` — production build (outputs to `dist/`)
- `pnpm run preview` — preview the production build locally
- `pnpm test` — run the Vitest test suite once
- `pnpm run test:watch` — run Vitest in watch mode
- `pnpm run test:screens` — build, then walk through the app in Google Chrome (must be installed) at desktop and phone sizes; pictures go to `screenshots/`

There is no linter or type checker configured in this project. The Vitest suite covers the pure modules under `src/utils/` (`dataset.js`, `csv.js`, `outputColumns.js`, `dataStore.js`, …) and the markup of some components. How the app looks and behaves in a browser is covered by `e2e/` (Playwright).

## Checks on a pull request

- `check-pr.yml` runs the tests and the build on every pull request.
- `check-screens.yml` runs `test:screens` when the change can affect the app (see its `paths`). Besides following the main flows, every `look()` in `e2e/app.spec.js` takes a picture and measures the layout: cut-off or covered controls, text spilling out of buttons, anything running off the screen, text inside a drawing that ends up under 10px.
- A passing check doesn't mean the screens look right. **Look at the pictures before asking for a merge**, and add a `look()` for a new screen or dialog. They are kept for a day as the run's `screenshots` artifact. Where artifacts can't be downloaded, take them from the job's log:

  ```
  gh api repos/tungwu1230/data-tools/commits/<sha>/check-runs --jq '.check_runs[] | select(.name=="browser") | .id'
  gh api repos/tungwu1230/data-tools/actions/jobs/<id>/logs | node e2e/pictures.js save <dir>
  ```
- Not covered: Safari and real iPhones, screen readers, large files.

## What this is

A single-page CSV merge tool (`CSV 合併工作台`, UI text is in Traditional Chinese). The user uploads multiple CSVs, picks one as the "base" file, joins the others onto it by matching key columns, selects/renames/reorders output columns, and exports the merged result as a CSV. Everything runs client-side; there is no backend.

## Architecture

`CsvMergeWorkbench.jsx` holds all state and renders one of two pages, chosen by the URL hash (`useRoute`, `utils/route.js`): the home page (`#/`, `HomePage`) or the workbench (`#/app`). Switching pages never reloads, so files and settings stay; a new page must keep its state there too. Without files the workbench shows `ImportScreen`. WorkspaceSheet shows the selected source or output. The four tools share state across desktop side panels and mobile dialogs. StepOutput (batch editing), StepDataQuality (detailed report) and ExploreMode load on demand. Keep drag-and-drop imports out of always-loaded hooks.

Hook responsibilities and how they connect (see `src/CsvMergeWorkbench.jsx` for the wiring):

- `useCsvFiles(request)` — owns the uploaded file list and which file is the merge base (`baseFile` vs `others`). Parsing happens in the data worker; main-thread file entries are light (`{ id, name, headers, rowCount, previewRows }`, no full `rows`). `handleUpload` resolves to `{ added, failed }`: one unusable file never drops the rest of the batch (`utils/importFiles.js`, the test surface), and `ImportFailures` names the failed ones in a dialog.
- `useJoinConfig(request, base, others)` — asks the data worker to suggest join keys per pair (`utils/joinKeys.js: suggestKeys`, by actual matches; `suggesting` is true until they arrive, and nothing is suggested when no column matches), retains user overrides by base and secondary file, and tracks confirmation of the current join. Also owns `combineKeys` (on by default) and derives `keyPairs`, the join keys to output as one column.
- `useCollections` — **global, persisted** named column sets ("collections"), saved via `window.storage` (see below), independent of any uploaded file.
- `useColumnSelection(files, collections)` — per-file column checkboxes plus the prefix-text/collection filter above them. The **single source of truth** for which columns appear in the output. Supports typing `$collection_name$` into the filter box to bulk-select a saved collection's columns (`utils/columns.js`). `setGroups` is the bulk tick/untick behind 全選/清除 (only the listed rows, so a search limits it); it remembers exactly which columns changed, and `bulkUndo` reverts those alone. Prunes state for removed files via the shared `utils/state.js: pruneByKey`.
- `useOutputColumns(files, selections, keyPairs)` — a **derived view** over `selections`: the output-column list comes straight from the selection (no separate copy). Only renaming/reordering/prefix-suffix live here, as transient overlays (`renameOverlay`, `orderPrefs`) on top of the derivation. Pure derivation lives in `utils/outputColumns.js: buildOutputCols` (the test surface). Reordering survives later selection changes. With `keyPairs`, each other file's key is folded into the base key's column (`foldedKeys` on that column); it shows while any of its keys is selected, and its checkbox sets all of them (`linkedColumns`).
- `useMerge(request, active, baseFile, others, outputCols, joinConfig, joinType)` — schedules a worker preview when all keys and at least one output column are present. Only summaries matching the current inputs enable export.
- `useDataQuality` / `useExploreMode` — analyze a source file or the current output in the worker. Output exploration uses disambiguated analysis headers without changing CSV labels. Opened without a column, Explore Mode starts on the one `utils/exploreAnalysis.js: suggestExploreColumn` picks (not an ID).
- `useRoute()` / `go(page)` — current page from the hash. Hash routes because GitHub Pages returns 404 for other paths; any hash that isn't `#/app` is the home page, so its section anchors (`#explore`) work.
- `useLeaveWarning(active)` — asks before a reload or close clears the workspace; on while user files (not the sample data) are loaded.
- `useCollectionSidebar` — local UI-only state for the collections sidebar (list vs. create-new-collection form); calls `useCollections.createCollection` to persist.

State crosses hook boundaries only by **derivation**, never by hand-wired write-back: `useOutputColumns` reads `selections` one-way, so there is no sync code to maintain.

Merge semantics (`utils/csv.js: computeMerge`): returns a **`Dataset`** value object (`utils/dataset.js`) — the single seam between the merge engine and its consumers (preview, CSV export, TSV copy, quality report). The dataset owns an ordered `columns` list and `rows` stored as arrays in that column order; cells are addressed by **stable column id** (`${fileId}::${column}`) through `cell()` / `rowObject()` / `toMatrix()`, never by display label — so two output columns may share a label without overwriting each other (see ADR-0001, ADR-0002). Uploaded file rows are likewise arrays aligned with the file's `headers` (`parseCsvText` renames repeated headers to `name_1`, like Papa's header mode). Join type is `left` (default), `inner`, or `outer` (full outer). The base file's rows are always the output row set for left/inner; outer additionally appends unmatched rows from other files. For each `other` file, its rows are indexed into a `Map` keyed by `theirKey`; duplicate keys keep only the first row and emit a warning. A combined key column (`foldedKeys`) shows the base value, and the other file's key on outer-join rows that have no base row. Missing join config for a file leaves its columns blank in the output with a warning, rather than failing. The dataset also emits a warning when two output columns share a display label.

### The data worker

`workers/dataWorker.js` is a single Web Worker, created once by `useSharedWorker` in `CsvMergeWorkbench.jsx`, whose `request(type, payload, { onProgress })` is passed to the hooks. It holds every uploaded file's full rows and the latest merge result (`utils/dataStore.js: createDataStore`, the test surface), so whole datasets never cross to the main thread: requests carry ids (`fileId`, `mergeId`) and responses carry summaries with at most `PREVIEW_ROWS` rows. `parse` decodes strict UTF-8 first and falls back to Big5 (`utils/encoding.js`), returning `encoding` and `garbled` with the summary. Request types: `parse`, `removeFile`, `suggestKeys`, `merge`, `quality`, `exportCsv` (returns a Blob), `exportTsv`, `explore`. Only the newest merge is kept; asking for an older `mergeId` is an error. If you add a feature that needs every row, add a request type there rather than shipping rows to the main thread.

### The storage adapter

`useCollections(storage)` takes the storage adapter as an argument (threaded from `main.jsx`), so the hook is testable through its interface — no global reach. The async load/persist logic lives in `utils/collectionsStore.js: createCollectionsStore(storage)`, which is the test surface (pure-ish, no React). `main.jsx` picks the adapter: it prefers the host environment's `window.storage` if present (the app was prototyped against such a host), else falls back to `storage/localStorageAdapter.js`. The adapter contract is `get(key) → { value } | null` and `set(key, value) → true` (the collections store calls them with a `false` second arg for host-env scope compatibility; the localStorage adapter ignores it). If you touch persistence, keep the adapter contract intact and keep `main.jsx`'s "prefer host, fall back to localStorage" wiring.

### The home page

`HomePage` introduces the four tools with small working demos (`HomeDemos.jsx`). `utils/homeDemo.js: buildHomeDemo` works out every figure they show by running the real merge, quality and distribution code on `sampleTables()`, the same tables as 用範例試試. Don't write results into the page by hand; the test there pins the ones its text relies on.

### Other notes

- Styles live in `src/styles/` and are imported in this order by `CsvMergeWorkbench.jsx` (order matters: later files win ties, e.g. `advanced.css`'s `.empty`):
  - `tokens.css` — design tokens on `:root` (colours, font sizes, spacing, radius, shadows). The only place raw colour values belong; everything else, inline styles included, uses `var(--…)`.
  - `workspace.css` — the main UI: element base styles (`button`, `input`, `select`) plus variant/layout classes.
  - `home.css` — the home page, scoped under `.landing`. Imported last.
  - `advanced.css` — the advanced dialogs (batch edit, quality report, explore mode, collection sidebars), scoped under `.wb`. Same tokens as the main UI.
- Base components live in `src/components/ui/` (`Button` with `variant` = default/primary/text/bare/ghost/danger, `size` = md/sm and `full`; `Input`, `Checkbox`, `Select` with `options`/`placeholder`). Use them everywhere instead of raw elements. They render the same elements with the variant classes, so the global element rules in `workspace.css` stay the base look. Keep inline `style` for values computed at runtime (bar widths, virtual-scroll offsets, table column widths); put everything else in CSS.
- Accessibility:
  - Text needs 4.5:1 and the focus ring 3:1 on the background they really sit on. `styles/contrast.test.js` lists the token pairs in use; add a pair when a colour goes on a new background. The focus ring is one global `:focus-visible` rule; a dark area sets `--focus-ring` to the inverse token.
  - Every field needs a `<label>` or `aria-label`; a placeholder is not a name.
  - `Modal` and `Panel` take focus when they open and give it back when they close. A button that disappears when pressed runs its update through `utils/keepFocus.js`. Use `aria-disabled` for a button that can become unavailable while it has focus (上移/下移).
- IDs for files/collections/output-columns are generated by `utils/ids.js: nextId()` (a module-level counter + timestamp), not UUIDs.
- Files with `// @ts-nocheck` (`main.jsx`) are plain JS but annotated to suppress false-positive DOM typing on the `window.storage` host-env read — this is not a TypeScript project overall. (`useCollections.js` previously carried the same annotation but no longer reaches `window.storage`, so it was removed.)
