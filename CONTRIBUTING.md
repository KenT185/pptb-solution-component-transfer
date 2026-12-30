# Contributing

## Development setup

Prerequisites: Node.js 18+ and [Power Platform ToolBox](https://www.powerplatformtoolbox.com/) desktop.

```bash
npm ci
npm test            # unit tests (planner, executor)
npm run build       # type check + production build to dist/
npm run validate    # pptb-validate (manifest checks, including URL reachability)
```

### Test locally in PPTB (without publishing)

1. Run `npm run dev-watch` (rebuilds `dist/` on every change).
2. In PPTB: **Settings → Show Debug Menu → Save**.
3. **Debug → Load Local Tool** → select this repository root (the folder with `package.json`, not `dist/`).
4. Open DevTools for the tool via **Help → Toggle Tool DevTools**.
5. After every rebuild close the tool tab and load it again (there is no hot reload).
6. Before publishing, stop `dev-watch`, run `npm run build` and test the production build the same way.

Use a **DEV / sandbox** environment and dedicated test solutions - the tool really changes the target solution.

Suggested manual test checklist: one and several sources, managed and unmanaged sources, tables with each scope, components already in the target, a failing operation (e.g. missing privileges), Cancel operation during a transfer, changing the connection, empty solutions, light and dark theme.

