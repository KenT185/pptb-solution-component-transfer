# Solution Component Transfer

[![CI](https://github.com/KenT185/pptb-solution-component-transfer/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/KenT185/pptb-solution-component-transfer/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/pptb-solution-component-transfer)](https://www.npmjs.com/package/pptb-solution-component-transfer)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/KenT185/pptb-solution-component-transfer/blob/main/LICENSE)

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

## Screenshots

### Select solutions and components

Choose one or more source solutions and one unmanaged target, then select the components to transfer.

![Main view with source solutions, target solution, and selected components](https://raw.githubusercontent.com/KenT185/pptb-solution-component-transfer/main/docs/screenshots/pptb-1-main-view.png)

### Choose the table scope

By default, only the subcomponents currently included in the source solution are selected. However, you can freely add or remove subcomponents - including selecting ones that are not part of the source solution.

![Table scope dialog with options for table metadata, columns, and relationships](https://raw.githubusercontent.com/KenT185/pptb-solution-component-transfer/main/docs/screenshots/pptb-2-scope-view.png)

### Preview the transfer

Review the components grouped by source solution and see which items are already in the target before starting.

![Transfer preview showing components grouped by source solution](https://raw.githubusercontent.com/KenT185/pptb-solution-component-transfer/main/docs/screenshots/pptb-3-preview-view.png)

### Track progress

Follow the transfer as it runs or cancel the remaining requests without undoing completed additions.

![Transfer progress bar, operation counts, and Cancel operation button](https://raw.githubusercontent.com/KenT185/pptb-solution-component-transfer/main/docs/screenshots/pptb-4-transferring-view.png)

### Review the results

Check the outcome of each operation, copy the report to the clipboard, or open the target solution in Power Apps.

![Transfer report showing which items were added or skipped](https://raw.githubusercontent.com/KenT185/pptb-solution-component-transfer/main/docs/screenshots/pptb-5-summary-view.png)

## APIs used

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
- Changes made by other users after the preview was prepared are not detected.
- Requires a security role that allows customizing solutions (for example System Customizer or System Administrator).

## AI Assistance

Parts of this tool were generated with GitHub Copilot and reviewed, tested, and maintained by the contributors listed in package.json.

## License

[MIT](LICENSE)
