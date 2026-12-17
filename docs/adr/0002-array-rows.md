# ADR-0002: Rows are stored as arrays; cells are still addressed by column id

- **Status**: Accepted
- **Date**: 2026-12-17
- **Amends**: [ADR-0001](0001-merged-rows-keyed-by-column-id.md) (row storage only)

## Context

ADR-0001 keyed each merged row as `{ [columnId]: value }` and rejected pure
positional rows because consumers would lose O(1) lookup by id. Since then the
data moved into the data worker (`utils/dataStore.js`) and files of 100k–200k
rows became the case to optimize. At 200k rows × 20 columns, building one object
per row dominated parsing (Papa `header: true`) and merging, and the objects
cost a lot of memory inside the worker.

## Decision

- Uploaded file rows are arrays aligned with the file's `headers`
  (`parseCsvText` parses with `header: false` and renames repeated header names
  the way Papa's header mode does: `a, a → a, a_1`).
- Merged `Dataset.rows` are arrays aligned with `Dataset.columns`.
- Cells are still addressed by **column id**: `Dataset` keeps an id → index map,
  so `cell(row, columnId)` stays O(1). `rowObject(row)` gives the old
  `{ [columnId]: value }` shape where a consumer wants it (the UI preview).
- Only the first `PREVIEW_ROWS` rows ever leave the worker, and they leave as
  objects, so the UI is unchanged.

Everything ADR-0001 protects still holds: labels may repeat, both columns
survive, nothing reads a cell by label.

## Consequences

- At 200k rows × 20 columns (two files), parsing both files went from 1.95 s
  to 0.81 s and the merge from 1.13 s to 0.40 s (Node, see PR description).
- Code inside the worker reads cells by index. Helpers that take a column
  (`utils/distribution.js`) just do `row[column]`, which works with an index.
- Tests write rows as objects for readability and convert them to arrays.
