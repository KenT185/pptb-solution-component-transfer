import { describe, expect, it } from 'vitest';
import { buildTransferPlan } from './planner';
import type { ComponentSelection, SourceComponent, SubcomponentRef, TableScope, TargetState } from '../types';

const SRC_A = 'aaaaaaaa-0000-0000-0000-000000000001';
const SRC_B = 'bbbbbbbb-0000-0000-0000-000000000002';
const TABLE_ID = '11111111-0000-0000-0000-000000000000';

function component(solutionId: string, componentType: number, objectId: string, name: string): SourceComponent {
    return {
        key: `${componentType}:${objectId}`,
        solutionId,
        componentType,
        objectId,
        displayName: name,
        schemaName: name,
        typeName: componentType === 1 ? 'Table' : 'System Form',
        isManaged: false,
        rootBehavior: null,
        subcomponents: [],
    };
}

function column(id: string, name: string): SubcomponentRef {
    return { key: `2:${id}`, componentType: 2, objectId: id, name, category: 'columns', typeName: 'Column' };
}

function table(solutionId: string, scope: TableScope): ComponentSelection {
    return { component: component(solutionId, 1, TABLE_ID, 'Account'), tableScope: scope };
}

const col1 = column('c1000000-0000-0000-0000-000000000000', 'new_one');
const col2 = column('c2000000-0000-0000-0000-000000000000', 'new_two');

describe('buildTransferPlan', () => {
    it('adds a component selected in several sources once, in the group of the first source', () => {
        const formId = 'f0000000-0000-0000-0000-000000000000';
        const plan = buildTransferPlan(
            [{ component: component(SRC_B, 60, formId, 'Main') }, { component: component(SRC_A, 60, formId, 'Main') }],
            [SRC_A, SRC_B],
            new Map(),
        );

        expect(plan.operations).toHaveLength(1);
        expect(plan.groups).toHaveLength(1);
        expect(plan.groups[0].solutionId).toBe(SRC_A);
        expect(plan.groups[0].items[0].alsoInSolutionIds).toEqual([SRC_B]);
    });

    it('merges table scopes from different sources', () => {
        const plan = buildTransferPlan(
            [
                table(SRC_A, { mode: 'selected', includeMetadata: false, subcomponents: [col1] }),
                table(SRC_B, { mode: 'selected', includeMetadata: true, subcomponents: [col1, col2] }),
            ],
            [SRC_A, SRC_B],
            new Map(),
        );

        expect(plan.operations.map((o) => o.kind)).toEqual(['tableMetadata', 'subcomponent', 'subcomponent']);
        expect(plan.operations[0].doNotIncludeSubcomponents).toBe(true);
        expect(plan.operations.slice(1).map((o) => o.objectId)).toEqual([col1.objectId, col2.objectId]);
    });

    it('uses a single "all subcomponents" operation when any source includes all objects', () => {
        const plan = buildTransferPlan(
            [table(SRC_A, { mode: 'selected', includeMetadata: true, subcomponents: [col1] }), table(SRC_B, { mode: 'all', includeMetadata: true, subcomponents: [] })],
            [SRC_A, SRC_B],
            new Map(),
        );

        expect(plan.operations).toHaveLength(1);
        expect(plan.operations[0]).toMatchObject({ kind: 'tableAll', doNotIncludeSubcomponents: false });
    });

    it('skips everything for a table already in target with all subcomponents', () => {
        const target: TargetState = new Map([[`1:${TABLE_ID}`, { rootBehavior: 0 }]]);
        const plan = buildTransferPlan([table(SRC_A, { mode: 'selected', includeMetadata: true, subcomponents: [col1] })], [SRC_A], target);

        expect(plan.operations.every((o) => o.skipReason)).toBe(true);
        expect(plan.operations.map((o) => o.skipReason)).toEqual(['Already in target (all subcomponents)', 'Already in target (all subcomponents)']);
    });

    it('adds metadata to a shell-only table and skips subcomponents already in target', () => {
        const target: TargetState = new Map([
            [`1:${TABLE_ID}`, { rootBehavior: 2 }],
            [col1.key, { rootBehavior: null }],
        ]);
        const plan = buildTransferPlan([table(SRC_A, { mode: 'selected', includeMetadata: true, subcomponents: [col1, col2] })], [SRC_A], target);

        expect(plan.operations.map((o) => [o.kind, o.skipReason ?? null])).toEqual([
            ['tableMetadata', null],
            ['subcomponent', 'Already in target'],
            ['subcomponent', null],
        ]);
        expect(plan.operations[2]).toMatchObject({ subcomponentType: 'Column', subcomponentName: 'new_two', subcomponentId: col2.objectId });
    });

    it('reports a table with nothing selected as skipped instead of calling the API', () => {
        const plan = buildTransferPlan([table(SRC_A, { mode: 'selected', includeMetadata: false, subcomponents: [] })], [SRC_A], new Map());

        expect(plan.operations).toHaveLength(1);
        expect(plan.operations[0].skipReason).toBe('No table metadata or subcomponents selected');
    });
});
