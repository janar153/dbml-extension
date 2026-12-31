# Full project quality audit — 2026-12-31

What this repo does: DBML Extension for VS Code renders live database and architecture diagrams, edits DBML, imports databases, and exports diagrams and SQL. It stores shared diagram layout in an adjacent file and integrates with Git. The assumed workload is one developer or a small team, including two VS Code windows editing the same diagram and diagrams up to 5,000 tables, as described in `specs/07-performance-budgets.md`.

Audited revision: `b48fd67` on `chore/update-dependencies`. The scan reviewed the README, package/build/test configuration, extension activation and message handling, layout persistence and Git flows, parser worker, diagnostics, import/export paths, renderer hot paths, relevant tests, and the two earlier audit reports. Findings are source-traced unless otherwise stated.

## Must fix

### [x] 1. Separate VS Code windows can overwrite each other's shared layout edits

**Fixed · data loss** — `src/extension/panel.ts:1297-1318`; `src/extension/layoutStore.ts:133-190`.

- **What this is:** Each extension host saves the shared `.dbml.layout.json` file.
- **Problem:** Resolved. Saves now serialize through a sidecar lock shared by extension hosts and merge keys changed since each host's baseline onto the latest disk layout.
- **Fix:** Implemented in `src/extension/layoutStore.ts` and `src/extension/panel.ts`; covered by a concurrent two-writer regression test.
- **If we skip it:** —

## Should fix

### [ ] 2. Prune Orphans leaves stale edge-layout entries behind

**Source-traced · incomplete cleanup** — `src/extension/panel.ts:257-282,303-332`.

- **What this is:** Prune Orphans removes layout records that no longer belong to the current schema.
- **Problem:** `computePrune()` filters tables, groups, and labels, but carries `currentLayout.edges` through unchanged. Delete a referenced table or relation, then run Prune Orphans: the old edge waypoints, colors, and side choices remain in the sidecar and the command reports no edge count.
- **Fix:** Keep edge entries whose stable ref IDs still exist in `lastValidSchema.refs`, remove the rest, and include the removed-edge count in the confirmation and completion messages. Add a panel test with one live and one orphan edge entry.
- **If we skip it:** Prune Orphans does not actually prune all layout data, and obsolete edge records accumulate in the shared file.

### [ ] 3. Reopening a large diagram reparses unchanged DBML

**Source-traced · user-visible delay** — `src/extension/panel.ts:605-620`; `src/extension/parseService.ts:19-23`; `src/extension/parseClient.ts:90-99,135-160`.

- **What this is:** Hiding a webview destroys it, and showing it again runs `hydrate()` to rebuild the diagram.
- **Problem:** `hydrate()` always calls `sendSchema()`, which submits a parse even if the entry file and imported modules are unchanged. The parser runs in a worker, so this does not block the extension host, but a large diagram still waits for the repeated parse and schema transfer. The earlier 5,000-table probe measured about a second for this work.
- **Fix:** Reuse the last successful parse only when the entry source and all imported module contents still match. If those inputs cannot be checked cheaply, retain the current parse behavior rather than caching stale schema. Add a large-diagram test that verifies an unchanged reveal reuses the parse while a module edit invalidates it.
- **If we skip it:** Switching back to a large background diagram repeats avoidable work and delays its display.

## Verification and coverage

- Cross-checked existing audit statuses against current implementation. F95's source and regression test are present; the earlier audit now marks it fixed. The previous probe about unchanged-file reparsing remains open, with its obsolete “synchronous extension-host block” claim corrected here.
- The cross-window fix has a concurrent two-writer filesystem regression test. It uses the repository's VS Code filesystem fake, so it does not start two real VS Code extension hosts.
- The current `Prune Orphans` implementation also leaves existing edge records untouched; its current tests do not cover that case.

**Verdict:** Cross-window sidecar writes are fixed. Complete pruning and avoid reparsing unchanged large diagrams next.

**Not checked:** Exhaustive line-by-line review of every source file, real VS Code behavior across two running extension hosts, manual rendering and accessibility checks, and performance measurements on the current revision. Earlier audit reports contain additional historical verification and open follow-ups.
