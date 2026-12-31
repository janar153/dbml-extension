# DBML Extension changelog

[GitHub repository](https://github.com/janar153/dbml-extension) · [Report an issue](https://github.com/janar153/dbml-extension/issues)

## 2.0.4

### Fixes and maintenance

- Mark label truncation safe for emoji after verifying the PNG and clipboard export regression test.
- Close the remaining layout and Git audit findings for disconnected-schema packing, merge ghost culling, literal watcher filenames, legacy view-state migration, and git virtual editors.
- Restore the working schema before a layout merge replaces time travel, and skip external reload work while a diagram panel is hidden.
- Keep Git overlays stable during external reloads, block edits across read-only canvas gestures, preserve diff navigation and ghosts, and fix keyboard, scrolling, zoom, and context-menu edge cases.
- Prevent overlapping shared layout writes from losing the latest diagram changes, and block writes when the sidecar cannot be read safely.
- Merge concurrent layout edits from separate VS Code windows under a cross-process sidecar lock.
- Prune orphan edge layout entries alongside tables, groups, and labels.
- Reuse a large diagram's last successful parse on reveal when its DBML and imported modules are unchanged.
- Adopt the sidecar text actually loaded during external reloads so branch reverts cannot be mistaken for write echoes.
- Re-post pending merge conflicts after a webview reload and keep conflicted sidecars protected from layout writes.
- Exit merge mode when conflicts are resolved or aborted outside the diagram, and reject stale Apply attempts without staging aborted content.
- Preserve edge routes, endpoint sides, ports, and colors when a DBML ref is rewritten in the opposite direction.
- Block diff entry during time travel, including late host replies, so past layouts cannot become editable working state.
- Prevent delayed auto-layout from overwriting table positions loaded during time-travel exits or disk reloads.
- Keep edge ordering and resets keyed consistently with rendered edges, and discard legacy parser-ID sidecar entries.
- Preserve cross-schema TableGroup membership and FK routing when a group is collapsed.
- Keep edge bounds and collapsed-group placement aligned with the rows rendered in PK/FK-only view.
- Preserve DBML default kinds in TypeORM exports, including SQL expressions, nulls, and quoted string values.
- Open diagrams for the DBML file selected in the Explorer, independent of the active editor.
- Place TypeORM one-to-one `@JoinColumn` on the structurally identified FK-holding entity.
- Preserve DBML literal and SQL-expression defaults on TypeORM primary columns.
- Preserve composite keys, relation targets/actions, nullable columns, and valid TypeScript names in TypeORM exports; warn on class-name collisions and unsupported PostgreSQL type suffixes.
- Keep selected-scope relation warnings and export the historical schema shown during Git time travel.
- Keep grouped layouts disjoint, protect async arrange and drag history, and include routed edges in canvas and export bounds.
- Preserve editable edge routing across resets and gestures, and keep layout ordering deterministic across locales.
- Preserve unsaved imported DBML modules in SQL exports and preserve SQLite `AUTOINCREMENT` during import.
- Protect diagram undo from save-time edits and recover parser requests after synchronous worker failures.
- Keep raster exports within canvas limits, disable edits when the entry DBML file is deleted, and refresh diagnostics when imported modules change.
- Release completed parser document channels to avoid session-long memory growth.

## 2.0.3

### Start from an existing database

- Import PostgreSQL, MySQL / MariaDB, or SQL Server schema scripts into an unsaved DBML draft beside a read-only diagram. The importer suggests MySQL for `AUTO_INCREMENT` and retries that dialect when another parser rejects the keyword.
- Import local SQLite tables, columns, indexes, and keys through a read-only connection. The importer reads schema metadata only. This command requires an extension host with built-in SQLite support.

### Edit DBML in VS Code

- Preview unsaved changes in the active file and its local imports. The diagram keeps the last valid schema while you fix errors in **Problems**.
- Navigate with **Outline**, breadcrumbs, **Go to Definition** (F12), and **Find All References** (Shift+F12). Get suggestions for tables, columns, and enums with Ctrl+Space.
- Use **Rename Symbol** (F2) to update matching references across DBML modules. The extension validates the proposed edits and rejects naming conflicts.

### Explore and rearrange diagrams

- **Focus relationships** filters a table’s neighborhood by depth, schema, and link type. Exit focus to restore your previous view.
- Hover over enum columns to see allowed values, including imported enums. Right-click a table or column to inspect notes, defaults, indexes, and checks.
- Move selected tables, a whole TableGroup, or the entire diagram together. Undo a move in one step.
- Drag between columns and choose **Create dependency** to draw directed lineage independently of foreign keys.

### Fixes and maintenance

- Same-table dependencies now loop outside the table on the canvas and in exports.
- Table header colors now appear in VS Code, Print Light, and Print Dark.
- Updated DBML core to 13.1.1, refreshed dependencies, and adjusted SQL export escaping for quoted values.

## 2.0.2

- Renamed the diagram’s schema export action to **Export Schema**.
- Added full-schema SQL downloads for MySQL / MariaDB, Oracle, SQLite, and SQL Server alongside PostgreSQL.
- Renamed **Export image** to **Export ERD** and added single-page PDF export using the SVG export settings.
- Enabled **PK/FK columns only** in both printer-friendly diagram themes.
- Updated DBML core to 13.0.0 and refreshed the layout and development tooling dependencies.

## 2.0.1

- Updated GitHub release automation to use artifact actions that run on Node.js 24.
- Updated the extension’s dependencies and build and test tooling.
- Embedded the demo GIF and screenshots in the GitHub and VS Code READMEs.

## 2.0.0

- Added native DBML syntax highlighting, comment toggling, bracket and quote pairing, and editor snippets alongside the diagram. Adapted the MIT-licensed language assets from [vscode-dbml by Matthew Meyers](https://github.com/mattmeyers/vscode-dbml) for current DBML structure, visualization, lineage, architecture, and module syntax.
- Live diagrams now resolve relative `use` and `reuse` declarations in trusted local projects and refresh when an imported file changes.

## 1.1.0 — 2026-11-22

First independent release of **DBML Extension**, based on **dddbml 0.4.2** by TWulfZ. This release consolidates the changes developed since that upstream baseline.

### Added

- **PostgreSQL export.** Export a full DBML schema as a SQL script with tables, keys, constraints, indexes, and enums. The TypeORM exporter remains available.
- **System architecture diagrams.** Use `diagram_type: arch` to show role-based nodes, nested groups, notes, and labeled links. Auto-arrange the diagram, drag groups with their contents, save positions in the layout sidecar, and export to SVG or PNG.
- **Project title blocks and notes.** Display project attributes, the title, and the overview on the canvas. Move and style the title and overview independently, include the project note in image exports, and embed sibling logos and images in title-block SVG exports.
- **Editable diagram labels.** Create and drag labels backed by standalone DBML notes, customize their fonts and sizes, and include them in image exports.
- **Named diagram views.** Select a DBML view to show and export its visible tables, groups, and labels. TableGroups use DBML colors and show notes on hover.
- **Printer-friendly editing and export.** Edit the diagram in light or dark print mode. Printer-friendly SVGs show full field labels and preserve the positions and routes edited in those modes. An optional headerless PK/FK column appears beside field names.

### Changed

- **Relationships.** References use crow’s-foot notation, including optional endpoints, and preserve DBML colors and details. Reference endpoints can move along all four table sides, with saved routes and undo/redo. Drag dependencies and architecture links to add bends or move either attachment while keeping existing bends. Saved routes carry through to image exports. References, dependencies, and architecture links share controls for actions such as **Reset line** and **Edge color**.
- **Canvas gestures.** Drag empty space with no tables selected to pan. Use Shift-drag to box-select.
- **Extension identity.** DBML Extension has its own icon, repository links, and VS Code extension ID (`janar153.dbml-extension`). Commands and settings use `dbml-extension.*`. If moving from dddbml, copy custom settings to the new namespace and update custom keybindings. Existing DBML and layout files remain readable.
- **Build and development workflow.** Packaging writes to `packages/` and retains the five most recently built release archives. Repository-local Codex skills cover engineering and Chromium and VS Code smoke testing.

### Fixed

- Fields that are both primary and foreign keys show their FK status on the canvas and in SVG exports.
- Inactive references appear as dotted lines and are omitted from foreign-key labels and TypeORM relations.
- Note and project-caption positions and typography are stored in the shared layout sidecar. Legacy inline note layout migrates on the next layout save.
- Updated the DBML parser to handle enum aliases and index column sort order.

## Upstream history

Changes through dddbml 0.4.2 belong to the original project and its contributors. See the [original dddbml changelog](https://github.com/TWulfZ/dddbml/blob/main/CHANGELOG.md).
