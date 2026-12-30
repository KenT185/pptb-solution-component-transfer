import type { OperationResult, OperationStatus, PlannedOperation } from '../types';

export const STATUS_LABELS: Record<OperationStatus, string> = {
    added: 'Added',
    skipped: 'Skipped',
    failed: 'Failed',
    notProcessed: 'Not processed',
};

export function operationLabel(operation: PlannedOperation): string {
    const sub = [operation.subcomponentType, operation.subcomponentName].filter(Boolean).join(' ');
    return sub ? `${operation.componentName} - ${sub}` : operation.componentName;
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
        ['Status', 'Component type', 'Component name', 'Subcomponent type', 'Subcomponent name', 'Subcomponent ID', 'Source', 'Details'].join('\t'),
        ...results.map((r) =>
            [
                STATUS_LABELS[r.status],
                r.operation.typeName,
                r.operation.componentName,
                r.operation.subcomponentType,
                r.operation.subcomponentName,
                r.operation.subcomponentId,
                context.solutionName(r.operation.sourceSolutionId),
                r.message ?? '',
            ].join('\t'),
        ),
    ];
    return lines.join('\n');
}
