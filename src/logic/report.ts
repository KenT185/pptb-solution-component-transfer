import type { OperationResult, OperationStatus } from '../types';

export const STATUS_LABELS: Record<OperationStatus, string> = {
    added: 'Added',
    skipped: 'Skipped',
    failed: 'Failed',
    notProcessed: 'Not processed',
};

export function operationLabel(result: OperationResult): string {
    const { componentName, detail } = result.operation;
    return detail ? `${componentName} - ${detail}` : componentName;
}

export function summarize(results: OperationResult[]) {
    const count = (s: OperationStatus) => results.filter((r) => r.status === s).length;
    return { added: count('added'), skipped: count('skipped'), failed: count('failed'), notProcessed: count('notProcessed') };
}

export function outcomeText(results: OperationResult[], cancelled: boolean): string {
    const s = summarize(results);
    if (!cancelled && s.failed === 0) return 'successful';
    if (s.added > 0) return 'partially successful';
    return cancelled ? 'cancelled' : 'failed';
}

/** Tab-separated report for the clipboard. */
export function formatReport(
    results: OperationResult[],
    context: { environment: string; target: string; finishedAt: Date; cancelled: boolean; solutionName: (id: string) => string },
): string {
    const s = summarize(results);
    const lines = [
        'Solution Component Transfer - report',
        `Environment: ${context.environment}`,
        `Target solution: ${context.target}`,
        `Finished: ${context.finishedAt.toLocaleString()}`,
        `Outcome: ${outcomeText(results, context.cancelled)}`,
        `Added: ${s.added}, Skipped: ${s.skipped}, Failed: ${s.failed}, Not processed: ${s.notProcessed}`,
        '',
        ['Status', 'Component', 'Type', 'Source', 'Details'].join('\t'),
        ...results.map((r) =>
            [STATUS_LABELS[r.status], operationLabel(r), r.operation.typeName, context.solutionName(r.operation.sourceSolutionId), r.message ?? ''].join('\t'),
        ),
    ];
    return lines.join('\n');
}
