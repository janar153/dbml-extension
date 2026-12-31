# Repository quality audit — 2026-12-30

What this repo does: DBML Extension for VS Code renders live database and architecture diagrams, edits DBML, imports databases, and exports diagrams and SQL. It stores shared design in an adjacent JSON file and integrates with Git. The assumed workload is one developer or a small collaborating team, multiple editor windows, and diagrams up to 5,000 tables (the target in `specs/07-performance-budgets.md`).

Audited revision: `377f4b4` on `chore/update-dependencies`. Check off the heading when its fix and regression test are complete. **Reproduced** means a targeted executable check demonstrated the failure. **Source-traced** means the failure follows from the current code, and the proposed regression case still needs to be run through VS Code or the test harness.

## Progress

| Priority | Open | Fixed |
| --- | ---: | ---: |
| Must fix | 1 | 7 |
| Should fix | 1 | 3 |
| Nice to have | 1 | 0 |
| Total | 3 | 10 |

## Must fix

### 1. [x] Git can discard changes in unrelated files

**Reproduced · data loss** — `src/extension/gitStages.ts:75-85,120-134,175-202`; `src/extension/panel.ts:928-934,976-988`.

- **What this is:** Git commands scope commits, discards and stashes to the diagram and its layout file.
- **Problem:** Git treats a filename as a pattern even after `--`. With both `schema[1].dbml` and `schema1.dbml` modified, querying status for the first returned both. Passing that result to the existing restore helper reverted the unrelated file; this was reproduced in a temporary Git repository.
- **Fix:** Use Git's `--literal-pathspecs` global option for commands that accept filenames, and add a real-Git test covering both names. Keep object references for `git show` separate from path arguments.
- **If we skip it:** Discard can permanently erase another diagram's work, and commit or stash can include changes the user did not select.

### 2. [x] Applying an old merge decision can overwrite a newer Git result

**Source-traced · data loss** — `src/extension/panel.ts:790-815,841-879,1252-1257`; `src/extension/mergeResolver.ts:27-43`.

- **What this is:** The visual merge resolver holds the three Git versions and the user's choices until Apply.
- **Problem:** Abort the merge from the terminal while the resolver is open, then click Apply before the debounced watcher refreshes. The host writes the retained merge and stages it without rereading the file or checking the index stages; the same gap exists in the automatic merge path.
- **Fix:** Check the retained conflict-marker text and Git stage object IDs immediately before writing, and refresh the resolver when either changes. Test an abort between reading the conflict and applying the choices.
- **If we skip it:** A resolved or aborted merge can be overwritten and staged again with obsolete choices.

### 3. [x] Shared layout writes can overlap and lose the latest edit

**Source-traced · data loss** — `src/extension/panel.ts:347-357,1225-1240,1252-1285`; `src/extension/layoutStore.ts:121-128`.

- **What this is:** A debounced save writes layout changes to a temporary file and renames it over the sidecar.
- **Problem:** Hold the first write open for more than 200 ms, then drag another table. Both flushes can read the same old sidecar and write the same `.tmp` path; the second write can replace the temporary content or either rename can fail. The host tracks promises for shutdown but does not serialize shared writes.
- **Fix:** Chain shared writes per diagram, reread the disk baseline inside that chain, and use unique temporary files so separate windows cannot collide. Extend the existing delayed-write harness with two shared layout changes and assert the latest positions survive.
- **If we skip it:** A slow disk or two windows can lose positions, colors, or edge edits even when both were visible on screen.

### 4. [x] An unreadable sidecar is treated as a missing file

**Source-traced · data loss** — `src/extension/layoutStore.ts:84-116`; `src/extension/panel.ts:753-778,1264-1275`.

- **What this is:** The host distinguishes missing, invalid and conflicted layout files before permitting a save.
- **Problem:** An existing sidecar that cannot be read, for example a file without read permission in a writable directory, is returned as `null`. The host adopts an empty layout; a later read failure also returns `null`, so the write guard allows replacement by rename.
- **Fix:** Treat only `FileNotFound` as missing. Propagate other read failures, retain the previous layout, and block writes until a successful read. Test a read error with a writable destination.
- **If we skip it:** A transient filesystem or permissions problem can replace a valid layout with an incomplete one.

### 5. [ ] SQL export ignores the unsaved imported modules shown in the diagram

**Reproduced at the SQL generator · wrong output** — `src/extension/panel.ts:473-498,632-649,665-672`; `src/extension/liveProject.ts:5-15`; `src/extension/exporters/sql.ts:12-16`.

- **What this is:** Live DBML projects use open editor buffers to preview imported modules. SQL export reparses the source.
- **Problem:** Add `name varchar` to an unsaved imported `users` table. The preview uses `liveProject()` with the dirty buffer, while SQL export receives `dbmlProject()` with disk paths only. I ran the generator against the same project with and without its buffer; the disk-only export omitted `name`.
- **Fix:** Retain the project snapshot associated with the last successful schema parse alongside `lastValidDbmlSource` and reuse it for export. Remove the duplicate `dbmlProject()` helper. Test that exporting an unsaved module includes the displayed column. If an imported file changed since the successful parse, refresh or refuse the export rather than silently mixing revisions.
- **If we skip it:** Generated database definitions can omit columns or constraints visible in the diagram.

### 6. [x] Diagram Undo can remove unrelated text typed during a save

**Source-traced · data loss** — `src/extension/schemaEditor.ts:232-242,268-285,301-307`.

- **What this is:** Diagram schema edits save the DBML file and record inverse text edits for Undo.
- **Problem:** If the user types a separate change while the asynchronous save is underway, `record()` sees text that differs from the expected change. It computes a diff all the way back to the original document, then stores a hash of the new text. Undo accepts that hash and removes the user's separate edit too.
- **Fix:** Capture and check the document version and the expected text around the edit/save boundary. Refuse diagram undo when the extra changes cannot be attributed safely to the diagram operation. Test typing an independent column while a mocked save waits.
- **If we skip it:** Undo can silently erase work from the source editor.

### 7. [x] SQLite import loses the AUTOINCREMENT guarantee without warning

**Reproduced · wrong output** — `src/extension/sqliteImport.ts:28-50,78-81`; `src/extension/exporters/sqlite.ts:110-116`.

- **What this is:** SQLite import reads database metadata and emits a DBML draft.
- **Problem:** Importing `CREATE TABLE records (id INTEGER PRIMARY KEY AUTOINCREMENT, value TEXT)` produced `"id" "INTEGER" [pk]` and an empty warnings list. A later SQLite export omits the original `AUTOINCREMENT` clause, allowing reuse of deleted high row IDs.
- **Fix:** Read the original table DDL from `sqlite_schema` to detect the actual AUTOINCREMENT keyword and mark the corresponding column `[increment]`, or warn explicitly if it cannot be preserved. Test import and re-export of an AUTOINCREMENT table.
- **If we skip it:** A migrated database can reuse identifiers that its original schema guaranteed would not be reused.

### 8. [x] A synchronous worker startup error permanently blocks parsing

**Reproduced · availability** — `src/extension/parseClient.ts:106-137,140-148`; `src/extension/parseService.ts:7-12`.

- **What this is:** A single worker handles parser, editor navigation and SQL import/export requests for the entire extension host.
- **Problem:** The queue sets `inFlight` before creating the worker or sending its message. If either call throws synchronously, the promise rejects but `inFlight` stays occupied. I injected a worker factory that throws; the next parse never settled and the factory was called only once.
- **Fix:** Catch synchronous startup and send failures in `pump()`, release the current job, use the existing crash reply path, and allow the next request to start a new worker. Add a test where the first factory call throws and the second succeeds.
- **If we skip it:** A temporary worker startup failure disables every parser-dependent feature until VS Code reloads.

## Should fix

### 9. [x] Stash selection can apply or drop a different stash

**Source-traced · wrong Git operation** — `src/extension/gitStages.ts:206-230`; `src/webview/render/gitPanel.tsx:224-239,254-265`; `src/extension/panel.ts:1024-1034`.

- **What this is:** The stash panel displays Git's numbered stash references and lets the user Apply or Pop one.
- **Problem:** Open the stash panel with `stash@{0}` selected, then push another stash in the terminal. The old displayed reference now identifies the new stash, and clicking Pop operates on that new entry.
- **Fix:** Include the stash commit ID in the list and message. Resolve the current selector by ID, and refuse with a refreshed list if the stash disappeared or changed. Test changing the stash list between rendering and clicking.
- **If we skip it:** The wrong changes can be applied to the working tree, and Pop can remove an unintended stash entry.

### 10. [x] Large raster exports can exceed their own canvas limit

**Reproduced · size boundary** — `src/webview/export/raster.ts:12-28,57-71`; `src/webview/export/raster.test.ts:1-35`.

- **What this is:** PNG and PDF exports reduce the requested scale to keep canvas memory and dimensions bounded.
- **Problem:** `fitScale(500000, 1000, 1)` returned `0.05`, which creates a 25,000-pixel-wide canvas despite its 16,384 limit. Very wide layouts are possible with a large diagram or widely separated saved positions.
- **Fix:** Remove the `0.05` minimum or reject exports below it with a clear SVG alternative. Add a test for a 500,000-unit-wide diagram that verifies the actual canvas dimensions remain within limits.
- **If we skip it:** Export can fail or allocate more memory than the stated safety budget permits.

### 11. [x] Deleting the entry DBML file leaves a stale editable diagram

**Source-traced · stale state** — `src/extension/panel.ts:638-644,675-690,1344-1353`.

- **What this is:** File watchers keep the diagram in sync with changes from Git and other editors.
- **Problem:** The entry-file watcher subscribes to create and change but never delete. Delete a closed entry file from the terminal while its diagram is open, and the panel has no entry-file event to trigger the missing-file state. Imported modules already handle deletion.
- **Fix:** Subscribe to `dbmlWatcher.onDidDelete(onDbmlFs)` and test removing the file from disk while keeping the panel open. Disable edits until the entry returns.
- **If we skip it:** The old schema can remain visible and layout actions can target a file that no longer exists.

### 12. [ ] Diagnostics for imported modules stay stale until the entry is edited

**Source-traced · missing test** — `src/extension/diagnostics.ts:8-39`; `src/extension/liveProject.ts:5-15`; `src/extension/panel.ts:1308-1337`.

- **What this is:** The Problems panel reports errors from live DBML source, including imported definitions.
- **Problem:** Open an entry that imports a missing table, then fix or rename that table in its module. Diagnostics only schedule the document whose event fired; the unchanged entry is never rechecked even though its imports changed. The diagram has its own dependency watchers, so it can disagree with Problems.
- **Fix:** Track the dependency paths returned by diagnostics or reuse a small dependency-aware scheduling step. Revalidate affected open entries when a module changes or closes. Test the entry's diagnostics clearing after fixing a module without editing the entry.
- **If we skip it:** Users can see errors that are already fixed or miss new errors caused by changes in imported modules.

## Nice to have

### 13. [ ] The worker remembers every completed document channel for the entire session

**Source-traced · small memory growth** — `src/extension/parseClient.ts:97-104,130-148,165-173`.

- **What this is:** The parser stores a most-recent request ID for each channel to suppress stale results.
- **Problem:** Opening, using editor tools on, and closing many distinct DBML files adds URI-specific channel keys to `latestId`. Completed channels are retained even after no request can reference the stored number.
- **Fix:** After settling the current latest job, delete its entry if there is no newer pending job. Clear the map on disposal. Test that superseded replies are still ignored and reopened channels still work.
- **If we skip it:** Memory grows with the number of unique files visited during a long-lived VS Code session, though each retained entry is small.

## Verification and coverage

- Reviewed the README, package dependencies and lockfile, build/package script, CI workflow, performance specification, prior audit headings, activation and message handling, schema parsing and editing, module resolution, shared and private layout persistence, Git operations, SQL/SQLite and TypeORM export paths, image/raster export, and relevant test cases. Codebase-memory mapped entry points and call relationships; source reads verified the cited paths because the index reported unresolved calls and some partial coverage.
- On this exact revision, the dependency-update run passed type checking and all 1,038 normal tests (107 files), built and verified the VSIX, and reported zero outdated direct dependencies and zero audit vulnerabilities. One deprecated transitive dependency (`@secretlint/secretlint-rule-preset-recommend`) remains; it is controlled by upstream tooling.
- During this audit, `pnpm run test:perf` passed all 8 tests in 2 files. Additional temporary executable checks reproduced findings 1, 5, 7, 8 and 10. Timing-dependent cases are explicitly marked source-traced. No production code, tracked tests or release files were changed.

**Verdict:** Fix the Git scoping and layout persistence issues first, then the schema edit/export correctness issues. The existing suite is extensive, and it misses these specific boundary cases.

**Lean:** Finding 5 can remove the duplicated project-construction helper (approximately 5 lines, 0 dependencies) while fixing export consistency.

**Not checked:** Exhaustive line-by-line review of all 268 TypeScript files, all renderer and routing geometry branches, keyboard and accessibility behavior in a real VS Code host, platform-specific filesystem races, execution of generated PostgreSQL/MySQL/Oracle/SQL Server scripts against real servers, and manual timing of every source-traced case. The audit is risk-focused and does not establish that the remaining code is defect-free.
