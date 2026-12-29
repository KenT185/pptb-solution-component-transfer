import { COMPONENT_TYPE_ENTITY } from '../dataverse/componentTypes';
import {
    RootBehavior,
    type ComponentSelection,
    type PlanGroup,
    type PlanItem,
    type PlannedOperation,
    type SourceComponent,
    type SubcomponentRef,
    type TableScope,
    type TargetState,
    type TransferPlan,
} from '../types';
import { categorySingular, describeScopeLong } from './scope';

interface MergedEntry {
    component: SourceComponent;
    solutionIds: string[];
    scope?: TableScope;
}

function mergeScopes(a: TableScope, b: TableScope): TableScope {
    if (a.mode === 'all' || b.mode === 'all') {
        return { mode: 'all', includeMetadata: true, subcomponents: [] };
    }
    const subs = new Map<string, SubcomponentRef>();
    for (const s of [...a.subcomponents, ...b.subcomponents]) {
        subs.set(s.key, s);
    }
    return {
        mode: 'selected',
        includeMetadata: a.includeMetadata || b.includeMetadata,
        subcomponents: [...subs.values()],
    };
}

/**
 * Builds the ordered list of AddSolutionComponent operations.
 * The same component selected from several sources becomes one operation (table scopes are merged);
 * it is shown in the group of the first source in `sourceOrder`.
 * Components already present in the target produce skipped operations.
 */
export function buildTransferPlan(selections: ComponentSelection[], sourceOrder: string[], target: TargetState): TransferPlan {
    const orderIndex = (solutionId: string) => {
        const i = sourceOrder.indexOf(solutionId);
        return i === -1 ? Number.MAX_SAFE_INTEGER : i;
    };
    const sorted = [...selections].sort((x, y) => orderIndex(x.component.solutionId) - orderIndex(y.component.solutionId));

    const merged = new Map<string, MergedEntry>();
    for (const sel of sorted) {
        const existing = merged.get(sel.component.key);
        if (!existing) {
            merged.set(sel.component.key, {
                component: sel.component,
                solutionIds: [sel.component.solutionId],
                scope: sel.tableScope,
            });
            continue;
        }
        if (!existing.solutionIds.includes(sel.component.solutionId)) {
            existing.solutionIds.push(sel.component.solutionId);
        }
        if (existing.scope && sel.tableScope) {
            existing.scope = mergeScopes(existing.scope, sel.tableScope);
        } else if (sel.tableScope) {
            existing.scope = sel.tableScope;
        }
    }

    let counter = 0;
    const nextId = () => `op-${++counter}`;
    const groups = new Map<string, PlanGroup>();
    const operations: PlannedOperation[] = [];

    for (const entry of merged.values()) {
        const c = entry.component;
        const primarySolutionId = entry.solutionIds[0];
        const base = {
            componentName: c.displayName,
            typeName: c.typeName,
            sourceSolutionId: primarySolutionId,
        };
        const itemOps: PlannedOperation[] = [];
        const inTarget = target.get(c.key);
        let scopeText = '-';
        let presentAllSubs = false;

        if (c.componentType === COMPONENT_TYPE_ENTITY) {
            const scope = entry.scope ?? { mode: 'all', includeMetadata: true, subcomponents: [] };
            scopeText = describeScopeLong(scope);
            presentAllSubs = inTarget?.rootBehavior === RootBehavior.IncludeSubcomponents;
            const allSubsReason = 'Already in target (all subcomponents)';

            if (scope.mode === 'all') {
                itemOps.push({
                    ...base,
                    id: nextId(),
                    kind: 'tableAll',
                    componentType: c.componentType,
                    objectId: c.objectId,
                    doNotIncludeSubcomponents: false,
                    detail: 'All subcomponents',
                    skipReason: presentAllSubs ? allSubsReason : undefined,
                });
            } else {
                if (scope.includeMetadata) {
                    const metadataPresent =
                        inTarget?.rootBehavior === RootBehavior.IncludeSubcomponents || inTarget?.rootBehavior === RootBehavior.DoNotIncludeSubcomponents;
                    itemOps.push({
                        ...base,
                        id: nextId(),
                        kind: 'tableMetadata',
                        componentType: c.componentType,
                        objectId: c.objectId,
                        doNotIncludeSubcomponents: true,
                        detail: 'Table metadata',
                        skipReason: presentAllSubs ? allSubsReason : metadataPresent ? 'Table metadata already in target' : undefined,
                    });
                }
                for (const sub of scope.subcomponents) {
                    itemOps.push({
                        ...base,
                        id: nextId(),
                        kind: 'subcomponent',
                        componentType: sub.componentType,
                        objectId: sub.objectId,
                        detail: `${capitalize(categorySingular(sub.category))} ${sub.name}`,
                        skipReason: presentAllSubs ? allSubsReason : target.has(sub.key) ? 'Already in target' : undefined,
                    });
                }
                if (itemOps.length === 0) {
                    itemOps.push({
                        ...base,
                        id: nextId(),
                        kind: 'tableMetadata',
                        componentType: c.componentType,
                        objectId: c.objectId,
                        doNotIncludeSubcomponents: true,
                        detail: 'Nothing selected',
                        skipReason: 'No table metadata or subcomponents selected',
                    });
                }
            }
        } else {
            itemOps.push({
                ...base,
                id: nextId(),
                kind: 'component',
                componentType: c.componentType,
                objectId: c.objectId,
                detail: '',
                skipReason: inTarget ? 'Already in target' : undefined,
            });
        }

        const skippedCount = itemOps.filter((o) => o.skipReason).length;
        let inTargetStatus: PlanItem['inTargetStatus'] = 'new';
        let inTargetText = 'No';
        if (skippedCount === itemOps.length) {
            inTargetStatus = 'present';
            inTargetText = presentAllSubs ? 'Already present (all subcomponents) - skip' : 'Already present - skip';
        } else if (skippedCount > 0) {
            inTargetStatus = 'partial';
            inTargetText = `Partially present (${skippedCount} of ${itemOps.length} skipped)`;
        }

        const item: PlanItem = {
            key: c.key,
            componentName: c.displayName,
            typeName: c.typeName,
            scopeText,
            inTargetText,
            inTargetStatus,
            alsoInSolutionIds: entry.solutionIds.slice(1),
            operations: itemOps,
        };

        let group = groups.get(primarySolutionId);
        if (!group) {
            group = { solutionId: primarySolutionId, items: [] };
            groups.set(primarySolutionId, group);
        }
        group.items.push(item);
        operations.push(...itemOps);
    }

    const orderedGroups = [...groups.values()].sort((a, b) => orderIndex(a.solutionId) - orderIndex(b.solutionId));
    return { groups: orderedGroups, operations };
}

function capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}
