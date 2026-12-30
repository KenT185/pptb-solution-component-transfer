import type { OperationResult, PlannedOperation, ProgressState } from '../types';

export interface ExecuteOptions {
    /** Returns a reason when no further requests may be sent (user cancel, connection changed). */
    cancelReason: () => string | null;
    onProgress: (state: ProgressState) => void;
    onResult?: (result: OperationResult) => void;
}

export interface ExecuteOutcome {
    results: OperationResult[];
    cancelled: boolean;
}

/**
 * Runs operations sequentially. Cancellation is checked before each request: a request already sent is awaited
 * and its real outcome recorded; remaining operations are reported as not processed. Nothing is rolled back.
 */
export async function executePlan(
    operations: PlannedOperation[],
    addComponent: (operation: PlannedOperation) => Promise<void>,
    options: ExecuteOptions,
): Promise<ExecuteOutcome> {
    const state: ProgressState = { total: operations.length, processed: 0, added: 0, skipped: 0, failed: 0 };
    const results: OperationResult[] = [];
    let cancelled = false;

    const record = (result: OperationResult) => {
        results.push(result);
        options.onResult?.(result);
    };

    options.onProgress({ ...state });

    for (const operation of operations) {
        const reason = options.cancelReason();
        if (reason) {
            cancelled = true;
            record({ operation, status: 'notProcessed', message: reason });
            continue;
        }

        if (operation.skipReason) {
            state.skipped++;
            state.processed++;
            record({ operation, status: 'skipped', message: operation.skipReason });
            options.onProgress({ ...state, current: operation });
            continue;
        }

        options.onProgress({ ...state, current: operation });
        try {
            await addComponent(operation);
            state.added++;
            record({ operation, status: 'added' });
        } catch (error) {
            state.failed++;
            record({ operation, status: 'failed', message: describeError(error) });
        }
        state.processed++;
        options.onProgress({ ...state, current: operation });
    }

    options.onProgress({ ...state, current: undefined });
    return { results, cancelled };
}

export function describeError(error: unknown): string {
    if (error === null || error === undefined) {
        return 'Unknown error';
    }
    if (typeof error === 'string') {
        return error;
    }
    if (typeof error === 'object') {
        const e = error as { message?: unknown; error?: { message?: unknown; code?: unknown }; status?: unknown };
        const inner = e.error && typeof e.error === 'object' ? e.error : undefined;
        const message = typeof inner?.message === 'string' ? inner.message : typeof e.message === 'string' ? e.message : '';
        const code = typeof inner?.code === 'string' ? inner.code : '';
        const status = typeof e.status === 'number' ? statusText(e.status) : '';
        const text = [code, message || status].filter(Boolean).join(' ');
        if (text) {
            return text;
        }
    }
    return String(error);
}

function statusText(status: number): string {
    if (status === 401) return 'Authentication failed, please reconnect';
    if (status === 403) return "You don't have permission";
    if (status === 404) return 'Not found, it may have been deleted';
    if (status === 429) return 'Too many requests, please wait';
    if (status >= 500) return 'Server error, try again later';
    return `HTTP ${status}`;
}
