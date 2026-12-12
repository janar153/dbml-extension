# DBML Extension for VS Code

**See your database schema as you type.** Open a live entity relationship diagram (ERD) beside your DBML, follow foreign keys across tables, and jump straight back to the column you want to change. Already have a database? Start from a SQL script or a local SQLite file.

[Install from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=janar153.dbml-extension) · [Try the Bookshop example](examples/bookshop.dbml) · [What’s new in 2.0.3](CHANGELOG.md) · [Report an issue](https://github.com/janar153/dbml-extension/issues)

![DBML source and its interactive database diagram side by side in VS Code.](docs/media/dbml-diagram-preview.png)

## Open your first diagram

1. In VS Code, open **Extensions**, search for `@id:janar153.dbml-extension`, and choose **Install**.
2. Open a `.dbml` file or paste the example below into a new file and save it as `shop.dbml`.
3. Run **DBML Extension: Open Diagram** from the Command Palette or click the diagram icon in the editor title bar.
4. Add a column under `orders`. The diagram updates before you save. Double-click a column in the diagram to return to its declaration.

```dbml
Table customers {
  id int [pk]
  email varchar [unique]
}

Table orders {
  id int [pk]
  customer_id int [not null, ref: > customers.id]
  placed_at timestamp
}
```

[Import a database](#import-a-database) · [Explore relationships](#explore-relationships) · [Edit DBML](#edit-dbml) · [Arrange the diagram](#arrange-the-diagram) · [Export](#export) · [Work with Git](#work-with-git)

## Import a database

| Starting point | Command Palette action | What it reads |
| --- | --- | --- |
| PostgreSQL, MySQL / MariaDB, or SQL Server | **DBML Extension: Import SQL as DBML…** | Schema definitions in a local `.sql` or `.ddl` script |
| SQLite | **DBML Extension: Import SQLite Database as DBML…** | Tables, columns, indexes, and keys through a read-only connection |

Both commands open an **unsaved DBML draft** beside a read-only diagram of the initial import. Review the conversion, save the draft as a `.dbml` file, then run **Open Diagram** for live updates.

![A MySQL script becomes an editable DBML draft and a diagram connecting customers and orders.](docs/media/sql-import.gif)

**SQL scripts.** Right-click a script in Explorer to start the import. The extension parses it locally without executing SQL or importing rows. Use a schema-only export and check dialect-specific constraints before saving. For `AUTO_INCREMENT`, the importer suggests MySQL and retries that dialect if another parser rejects the keyword. [Try the sample SQL script](examples/test.sql).

**SQLite files.** Choose a local database file. The extension reads metadata only and requires a VS Code extension host with built-in `node:sqlite`. Review views, triggers, CHECK and generated expressions, partial or expression indexes, and foreign key actions separately. These are outside the SQLite import.

## Explore relationships

**Which tables depend on an order?** Right-click `orders` in the [Bookshop example](examples/bookshop.dbml) and choose **Focus relationships**. One hop shows customers and order items. Increase the depth to two to include books. Filter by schema or link type, then press **Esc** to restore your previous view.

![Focus relationships shows orders and the two tables one hop away, with controls for depth, schema, and links.](docs/media/relationship-focus.png)

**What does a column allow?** Hover over an enum column for its allowed values, including imported enums. Right-click and choose **Inspect column** or **Inspect table** to see defaults, notes, indexes, and checks. For DBML `records`, click the row-count badge to preview sample data.

![Inspecting orders.status shows the pending default, four allowed values, a shipping note, and the table index.](docs/media/column-inspector.png)

Hover over a relationship to see the columns, cardinality, and update or delete actions. Crow’s-foot markers show whether each end allows zero, one, or many records. Use **PK/FK columns only** to simplify a busy diagram.

## Edit DBML

VS Code highlights DBML syntax, offers snippets, and reports errors in **Problems** even when the diagram is closed. While you fix a syntax error, the diagram keeps the last valid schema visible.

| In the editor | Action |
| --- | --- |
| Ctrl+Space | Suggest tables, reference columns, and enum types |
| F12 | Jump to a table, column, or enum declaration |
| Shift+F12 | Find references across DBML modules |
| F2 | Rename a symbol and its matching uses, with conflict checks |
| Outline and breadcrumbs | Navigate tables, columns, groups, enums, and enum values |
| Ctrl+click a table block | Focus the table in the diagram |

![DBML syntax highlighting for tables, columns, and references in VS Code.](docs/media/dbml-language-support.png)

In trusted local workspaces, the live diagram follows `use` and `reuse` and previews unsaved edits in imported modules. Keep modules inside the workspace folder, or alongside the entry file and its subfolders when working without a workspace. Diagram-assisted edits and Git revision views work on a single file. Edit imported declarations in the source editor.

### Make changes from the diagram

- Right-click empty space and choose **New table here**. Create a table inside a group to add it to that `TableGroup`.
- Right-click a table and choose **Add field** to start a new column in the editor.
- Drag the dot on a column’s right edge onto another column. Choose a cardinality for a foreign key or **Create dependency** to draw a directed `Dep` from the first column to the second. Dependencies leave foreign keys unchanged.
- Right-click a table, field, or relationship to delete it. Review affected items before confirming. Use **Ctrl+Z** in the diagram to undo.

Dashed arrows show data lineage. Dependencies between columns of the same table loop outside the table, including in exports. Toggle **Diagram Views → Dependencies** to hide or show them.

## Arrange the diagram

![Moving a table while relationship lines follow it.](docs/media/dbml-in-action.gif)

| Goal | Gesture or command |
| --- | --- |
| Move several tables | Hold Shift, Ctrl, or Cmd and click tables, then drag a selected table |
| Select an area | Shift+drag on empty space. Press Esc to clear the selection |
| Move a whole group | Drag the TableGroup label or its collapsed node |
| Move everything | Focus the canvas, press Ctrl+A or Cmd+A, then drag a selected item |
| Arrange a large schema | Run **Auto-arrange Diagram…** for all, new, or selected tables |
| Pan and zoom | Hold Space and drag, or use the middle mouse button. Scroll to zoom |
| Fit or reset the view | Ctrl+1 to fit, Ctrl+0 to reset |
| Undo or redo | Ctrl+Z or Ctrl+Shift+Z |

Use **Diagram Views** to find tables, hide individual tables, or collapse a bounded context into one node. Zoom out for a simplified overview. Adjust zoom limits, density, grid snapping, and layout spacing in **Settings** or search VS Code settings for `dbml-extension`.

### Route a relationship

Drag an endpoint to any side of a table, slide a segment, or drag a handle to add a bend. Double-click a bend to remove it. Right-click the line for **Edge color** or **Reset line**.

![Moving a relationship endpoint from the left side to the top of the books table.](docs/media/diagram-edge-endpoint.gif)

### Choose a diagram theme

Table header colors work in all three appearances. Select a preview to see it at full size.

| VS Code theme | Printer-friendly light | Printer-friendly dark |
| --- | --- | --- |
| [![Bookshop diagram using VS Code colors and colored table headers.](docs/media/diagram-theme-vscode.png)](docs/media/diagram-theme-vscode.png) | [![Bookshop diagram on a white canvas with PK and FK labels.](docs/media/diagram-theme-print-light.png)](docs/media/diagram-theme-print-light.png) | [![Bookshop diagram on a dark canvas with PK and FK labels.](docs/media/diagram-theme-print-dark.png)](docs/media/diagram-theme-print-dark.png) |

## Export

| Command | Output |
| --- | --- |
| **Export Schema** | Full-schema SQL for PostgreSQL, MySQL / MariaDB, SQL Server, Oracle, or SQLite |
| **Export Schema** | TypeORM entities for PostgreSQL from all or selected tables |
| **Export ERD** | PNG, SVG, single-page PDF, or a clipboard image of the diagram, current view, or selection |

Choose SVG for large diagrams or the printer-friendly option for handouts. PDF embeds a raster rendering at the selected resolution. Check types, defaults, and constraints against the target SQL dialect. SQLite exports use names such as `billing.invoices` for tables in named schemas.

## Work with Git

Commit `schema.dbml` and `schema.dbml.layout.json` together. The DBML describes your data. The adjacent JSON file stores shared positions, colors, and line bends. Your zoom, camera position, and hidden or collapsed groups stay local to VS Code.

From the canvas, review column changes against HEAD, browse history, or commit, stash, and discard changes to the diagram files. Resolve layout conflicts visually by choosing between the proposed positions.

## Design vs data

A color picked in the diagram overrides the table’s DBML `headercolor`. **Reset** restores the DBML color, then the group or theme fallback. Changing a color in the diagram leaves your schema text untouched.

Use **Prune orphan layout entries** to remove stale entries after deleting tables or groups. **Reset Layout** drops saved positions and runs auto-layout again.

## System architecture diagrams

Set `diagram_type: arch` in the front matter and open the file with **DBML Extension: Open Diagram**.

```dbml
---
diagram_type: arch
title: Orders platform
---
Internet clients
Server "Orders API" as api
Database "Orders database" as db [type: 'postgres']
Group Production { api db }
Link: clients > api [proto: HTTPS, host: 'api.example.test']
Link: api > db
```

Edit nodes, links, groups, and notes in the source. Drag a group to move its contents together. Use local image files or embedded image data for custom icons. Remote URLs fall back to the default symbol.

[Open the library architecture example](examples/library-architecture.dbml) · [Architecture syntax](https://dbml.dbdiagram.io/syntax/system-architecture/)

## Compatibility and support

- Requires VS Code 1.85 or newer. SQLite import also requires built-in SQLite support in the extension host.
- The extension uses the official `@dbml/core` v13 parser. It supports TablePartials, quoted identifiers, schemas, aliases, composite keys, self-references, and inline, short, and long references. [DBML syntax guide](https://dbml.dbdiagram.io/docs/)
- Moving from dddbml? Existing DBML and layout files work as they are. Copy custom settings and keybindings from `dddbml.*` to `dbml-extension.*`.

[GitHub repository](https://github.com/janar153/dbml-extension) · [Build and contribute](CONTRIBUTING.md) · [Release notes](CHANGELOG.md) · [Report an issue](https://github.com/janar153/dbml-extension/issues)

## License and credits

DBML Extension is an independently maintained fork of [dddbml by TWulfZ](https://github.com/TWulfZ/dddbml), distributed under the [MIT license](LICENSE). Editor language support adapts [vscode-dbml by Matthew Meyers](https://github.com/mattmeyers/vscode-dbml). See the [language support license](THIRD-PARTY-LICENSE-vscode-dbml.txt) and [PDF export license](THIRD-PARTY-LICENSE-pdf-export.txt).
