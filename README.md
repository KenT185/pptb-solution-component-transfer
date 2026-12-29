# Solution Component Transfer

A [Power Platform ToolBox](https://www.powerplatformtoolbox.com/) tool that adds selected components from one or more **source** solutions to a single **unmanaged target** solution in the same Dataverse environment.

Components are **copied by reference** (added to the target solution). Nothing is removed from the source solutions and no component is created, changed or deleted in the environment.

## Features

- Load all visible solutions from the active connection (the Default Solution is not listed).
- Select one or more source solutions (filter: All / Unmanaged / Managed) and exactly one unmanaged target solution. All components of a selected source are selected by default.
- Browse root components of the selected sources with search, type and source filters and sorting by name, type, source and managed status.
- Managed components (also inside unmanaged solutions) can be selected.
- Tables: choose the scope in a separate dialog - **Include table metadata** (on by default), individual subcomponents (columns, relationships, keys, forms, views, charts, business rules) or **All subcomponents**. The default scope mirrors the source solution.
- Preview grouped by source solution, with the current state of the target solution (already present components are skipped). The same component selected in several sources is added only once.
- Progress indicator based on the planned operations, with **Cancel operation**.
- Final report per operation (Added / Skipped / Failed / Not processed) that can be copied to the clipboard.
- Open any solution in Power Apps (maker portal) directly from the tool.

## What this tool changes

| Changes | Does not change |
| --- | --- |
| Adds solution components to the selected **unmanaged target solution** using the Dataverse [`AddSolutionComponent`](https://learn.microsoft.com/power-apps/developer/data-platform/webapi/reference/addsolutioncomponent) action with `AddRequiredComponents = false`. | Source solutions (no component is removed from them). |
| For tables, `DoNotIncludeSubcomponents` is `true` for "table metadata" and `false` for "All subcomponents". | Component definitions, data, or other solutions. |

Safeguards:

- The target list contains only unmanaged solutions (system solutions `Default`, `Active` and `Basic` are excluded). A solution cannot be both a source and the target.
- Nothing is written before you review the **Preview** and click **Start transfer**. The preview re-reads the target solution, shows the environment and target, and marks components that are already present.
- The active connection is verified again when you click **Start transfer**. If the connection changes, the preview is discarded; if it changes during a transfer, no further requests are sent.
- Closing the tool during a transfer shows a warning.

### Reverting changes

There is **no automatic undo**. Use the report to see what was added and, if needed, remove those components from the target solution in Power Apps (**Solutions → target → select component → Remove → Remove from this solution**). Do **not** choose *Delete from this environment*, which deletes the component itself.

Note from Microsoft: once a table is added with **All subcomponents** ("Include all objects") this cannot be undone in place; to segment the table again it must be removed from the solution and added again. See [Use table segmentation in solutions](https://learn.microsoft.com/power-platform/alm/segmented-solutions-alm).

## Usage

1. Connect to a Dataverse environment in Power Platform ToolBox and open the tool.
2. Click **Load solutions**.
3. Select one or more source solutions and the target solution.
4. Select the components to add. For tables, click the **⚙** scope button to choose metadata and subcomponents.
5. Click **Preview transfer**, review the operations and click **Start transfer**.
6. Review the report. Use **Copy report** or **Open target solution** to check the result.

## How it works

Only documented Dataverse APIs are used:

| Purpose | API |
| --- | --- |
| Solutions | `solution` table (`isvisible eq true`, excluding unique name `Default`) |
| Components and table segmentation | `solutioncomponent` table (`componenttype`, `objectid`, `rootcomponentbehavior`, `rootsolutioncomponentid`) |
| Display names | `msdyn_solutioncomponentsummary` (falls back to table metadata or the component ID) |
| Cloud flow / process type | `workflow.category` |
| Table subcomponents | Table metadata (`Attributes`, relationships, `Keys`) and `systemform`, `savedquery`, `savedqueryvisualization`, `workflow` (business rules) |
| Add component | `AddSolutionComponent` |
| Maker portal link | `RetrieveCurrentOrganization` (environment ID) |

Table scope mapping (see `rootcomponentbehavior` on [solutioncomponent](https://learn.microsoft.com/power-apps/developer/data-platform/reference/entities/solutioncomponent)):

| Scope in the tool | Operations |
| --- | --- |
| All subcomponents | One `AddSolutionComponent` for the table with `DoNotIncludeSubcomponents = false` |
| Include table metadata | One `AddSolutionComponent` for the table with `DoNotIncludeSubcomponents = true` |
| Selected subcomponents | One `AddSolutionComponent` per selected subcomponent |

## Limitations

- **No dependency analysis.** Required components are not added (`AddRequiredComponents = false`). Check missing dependencies in Power Apps before exporting the target solution.
- **No automatic undo** (see *Reverting changes*).
- A table without metadata and without any selected subcomponent cannot be added on its own; such a selection is reported as skipped.
- Whether a component type can be added to a solution is decided by Dataverse. Unsupported cases are reported as failed with the Dataverse error message.
- Changes made by other users after the preview was prepared are not detected.
- Display names come from the component summary and may fall back to the component ID for some component types.
- Requires a security role that allows customizing solutions (for example System Customizer or System Administrator).

## Development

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

## AI Assistance

This tool was developed with significant assistance from an AI coding assistant (GitHub Copilot). The code must be reviewed by the maintainer and tested manually against a real Dataverse environment before each release.

## License

[MIT](LICENSE)
