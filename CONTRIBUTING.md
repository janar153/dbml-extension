# Contributing to DBML Extension

Use Node.js 24 and the pnpm version pinned in `package.json`.

## Development

```bash
pnpm install
pnpm build            # extension (esbuild) + webview (vite)
pnpm run test:gen     # generate fixtures
pnpm test             # vitest
pnpm typecheck
```

Run `pnpm test:perf` on an idle machine to check the absolute drag-frame and A* routing budgets against `huge.dbml`. The regular suite runs the same cases and checks correctness and relative drag speedups.

Press `F5` to launch an Extension Development Host, open a `.dbml` there (e.g. `test/fixtures/huge.dbml`, 5000 tables) and run **DBML Extension: Open Diagram**. `pnpm watch:extension` / `pnpm watch:webview` rebuild on change.

- `src/extension/` — VS Code host: parsing, layout file I/O, Git, exporters, panel lifecycle.
- `src/webview/` — Preact + Zustand renderer: culling, LOD, edges, drag, panels.
- `src/shared/` — types crossing the `postMessage` boundary.
- `specs/` — design documents (Spanish). If you change a pipeline, update its spec in the same PR.

See [performance budgets](specs/07-performance-budgets.md) for measurement instructions.

## Install a local build

Run `pnpm run package` from the repository root to build a VSIX in `packages/`.
The five most recently built release archives are retained, including releases
from before the rename. Rebuilding the same version replaces its archive.

```bash
code --install-extension "packages/dbml-extension-$(node -p 'require("./package.json").version').vsix"
```

## CI and releases

Pull requests targeting `main` generate test fixtures, type-check, run the test
suite, and build and verify the VSIX. Require the **Validate extension** check
in the GitHub rules for `main` to block merges while validation is pending or
failing.

Updates to `main` repeat those checks and publish a GitHub release with the
validated VSIX for a new version in `package.json`. The workflow publishes the
same release asset to the VS Code Marketplace and skips versions already
published there. Bump the version in `package.json` for each release.

Before the first Marketplace release, sign in to
[Manage Publishers & Extensions](https://marketplace.visualstudio.com/manage)
and create the publisher with ID `janar153` if you don't already own it. Under
**Trusted Publishing**, create a policy with repository owner `janar153`,
repository `dbml-extension`, workflow `extension.yml`, and an empty environment
field. GitHub Actions authenticates with OIDC and needs no Marketplace secret.
See the [Trusted Publishing guide](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#publish-with-github-actions-and-trusted-publishing).

Whenever you set or change the extension version in `package.json`, run
`pnpm run package` and verify the resulting
`packages/dbml-extension-<version>.vsix` with `unzip -t` before opening or
updating the release PR.
