import { describe, expect, it, vi } from 'vitest';
import { executePlan } from './executor';
import type { PlannedOperation } from '../types';

function op(id: string, skipReason?: string): PlannedOperation {
    return {
        id,
        kind: 'component',
        componentType: 60,
        objectId: `${id}0000000-0000-0000-0000-000000000000`,
        componentName: id,
        typeName: 'System Form',
        subcomponentType: '',
        subcomponentName: '',
        subcomponentId: '',
        sourceSolutionId: 'source',
        skipReason,
    };
}

describe('executePlan', () => {
    it('continues after a failed operation and reports each result', async () => {
        const add = vi.fn(async (o: PlannedOperation) => {
            if (o.id === 'b') throw { status: 403 };
        });

        const outcome = await executePlan([op('a'), op('b'), op('c')], add, { cancelReason: () => null, onProgress: () => {} });

        expect(outcome.cancelled).toBe(false);
        expect(outcome.results.map((r) => r.status)).toEqual(['added', 'failed', 'added']);
        expect(outcome.results[1].message).toBe("You don't have permission");
    });

    it('does not call the API for skipped operations', async () => {
        const add = vi.fn(async () => {});

        const outcome = await executePlan([op('a', 'Already in target'), op('b')], add, { cancelReason: () => null, onProgress: () => {} });

        expect(add).toHaveBeenCalledTimes(1);
        expect(outcome.results.map((r) => r.status)).toEqual(['skipped', 'added']);
    });

    it('finishes the in-flight request on cancel and marks the rest as not processed', async () => {
        let reason: string | null = null;
        const add = vi.fn(async () => {
            reason = 'Cancelled by user';
        });
        const progress: number[] = [];

        const outcome = await executePlan([op('a'), op('b'), op('c')], add, {
            cancelReason: () => reason,
            onProgress: (s) => progress.push(s.processed),
        });

        expect(add).toHaveBeenCalledTimes(1);
        expect(outcome.cancelled).toBe(true);
        expect(outcome.results.map((r) => r.status)).toEqual(['added', 'notProcessed', 'notProcessed']);
        expect(outcome.results[2].message).toBe('Cancelled by user');
        expect(progress.at(-1)).toBe(1);
    });
});
