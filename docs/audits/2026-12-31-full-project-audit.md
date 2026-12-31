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

### [x] 2. Prune Orphans leaves stale edge-layout entries behind

**Source-traced · incomplete cleanup** — `src/extension/panel.ts:257-282,303-332`.

- **What this is:** Prune Orphans removes layout records that no longer belong to the current schema.
- **Problem:** Resolved. `computePrune()` now filters edge layout by stable ref ID and reports removed edge counts in both prompts.
- **Fix:** Implemented in `src/extension/panel.ts`; covered by a panel test with a live relation and an orphan edge entry.
- **If we skip it:** —

### [x] 3. Reopening a large diagram reparses unchanged DBML

**Source-traced · user-visible delay** — `src/extension/panel.ts:605-620`; `src/extension/parseService.ts:19-23`; `src/extension/parseClient.ts:90-99,135-160`.

- **What this is:** Hiding a webview destroys it, and showing it again runs `hydrate()` to rebuild the diagram.
- **Problem:** Resolved. Reveals reuse the last successful schema when the entry source and every imported module content match; changed or missing inputs trigger a fresh worker parse.
- **Fix:** The parser now returns the exact imported source snapshot used for the schema, and hydration validates it before reuse. Tests verify unchanged reveal reuse and imported-module invalidation.
- **If we skip it:** —

## Verification and coverage

- Cross-checked existing audit statuses against current implementation. F95's source and regression test are present; the earlier audit marks it fixed. The unchanged-file reparsing probe is now closed by this finding and its regression test.
- The cross-window fix has a concurrent two-writer filesystem regression test. It uses the repository's VS Code filesystem fake, so it does not start two real VS Code extension hosts.
- `Prune Orphans` now removes stale edge records, covered by the panel regression test above.

**Verdict:** All three findings are fixed: cross-window sidecar writes, orphan edge pruning, and unchanged large-diagram reparsing on reveal.

**Not checked:** Exhaustive line-by-line review of every source file, real VS Code behavior across two running extension hosts, manual rendering and accessibility checks, and performance measurements on the current revision. Earlier audit reports contain additional historical verification and open follow-ups.
