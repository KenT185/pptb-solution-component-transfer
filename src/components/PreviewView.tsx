import { useState } from 'react';
import type { PlanItem, PlannedOperation, Solution, TransferPlan } from '../types';

interface Props {
    plan: TransferPlan;
    environmentName: string;
    environmentHost: string;
    sourceSolutionIds: string[];
    target: Solution;
    solutionName: (id: string) => string;
    solutionById: (id: string) => Solution | undefined;
    refreshedAt: Date;
    starting: boolean;
    onBack: () => void;
    onStart: () => void;
}

function inTargetCell(op: PlannedOperation) {
    return <td className={`sep${op.skipReason ? ' wa' : ''}`}>{op.skipReason ? `⚠ ${op.skipReason} - skip` : 'No'}</td>;
}

function inTargetSummary(item: PlanItem) {
    const skipped = item.operations.filter((o) => o.skipReason).length;
    const total = item.operations.length;
    if (skipped === 0) return <td className="sep">No</td>;
    if (skipped === total) return <td className="sep wa">⚠ Already in target - skip</td>;
    return (
        <td className="sep wa">
            ⚠ {skipped} of {total} already in target - skip
        </td>
    );
}

export function PreviewView({ plan, environmentName, environmentHost, sourceSolutionIds, target, solutionName, solutionById, refreshedAt, starting, onBack, onStart }: Props) {
    const runnable = plan.operations.filter((o) => !o.skipReason).length;
    const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

    const toggle = (key: string) =>
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });

    const actions = (
        <div className="row end">
            <button className="btn" onClick={onBack} disabled={starting}>
                ← Back
            </button>
            <button className="btn pri" onClick={onStart} disabled={starting || runnable === 0} title={runnable === 0 ? 'Everything is already in the target solution' : undefined}>
                Start transfer
            </button>
        </div>
    );

    const componentCells = (item: PlanItem) => (
        <>
            <td>{item.typeName}</td>
            <td>
                {item.componentName}
                {item.alsoInSolutionIds.length > 0 && <span className="mut"> (also in {item.alsoInSolutionIds.map(solutionName).join(', ')})</span>}
            </td>
        </>
    );

    return (
        <section>
            <div className="f">
                <div className="t">
                    <span>Preview transfer</span>
                    <span className="mut">refreshed {refreshedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className="b">
                    {actions}
                    <div className="p preview-info">
                        <div>
                            Environment: <b>{environmentName}</b> <span className="mut">({environmentHost})</span>
                        </div>
                        <div>
                            Transferring from solutions: <b>{sourceSolutionIds.map(solutionName).join(', ')}</b>
                        </div>
                        <div>
                            Transferring to solution: <b>{target.friendlyName}</b>
                        </div>
                    </div>
                    {plan.groups.map((group) => {
                        const source = solutionById(group.solutionId);
                        return (
                            <details key={group.solutionId} open>
                                <summary>
                                    Solution: <b>{solutionName(group.solutionId)}</b>
                                    {source?.isManaged && <span className="tag">Managed</span>} ({group.items.length} component{group.items.length === 1 ? '' : 's'})
                                </summary>
                                <div className="scroll">
                                    <table className="grouped">
                                        <thead>
                                            <tr>
                                                <th colSpan={2} className="group">
                                                    Component
                                                </th>
                                                <th colSpan={2} className="group sep">
                                                    Subcomponent
                                                </th>
                                                <th rowSpan={2} className="sep">
                                                    In target?
                                                </th>
                                            </tr>
                                            <tr>
                                                <th>Type</th>
                                                <th>Name</th>
                                                <th className="sep">Type</th>
                                                <th>Name</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {group.items.map((item) => {
                                                if (item.operations.length === 1) {
                                                    const op = item.operations[0];
                                                    return (
                                                        <tr key={op.id}>
                                                            {componentCells(item)}
                                                            <td className="sep">{op.subcomponentType || '-'}</td>
                                                            <td>{op.subcomponentName || '-'}</td>
                                                            {inTargetCell(op)}
                                                        </tr>
                                                    );
                                                }
                                                const isOpen = expanded.has(item.key);
                                                return [
                                                    <tr key={item.key}>
                                                        {componentCells(item)}
                                                        <td colSpan={2} className="sep">
                                                            <button className="expand" onClick={() => toggle(item.key)} aria-expanded={isOpen}>
                                                                {isOpen ? '▾' : '▸'} {item.operations.length} subcomponents
                                                            </button>
                                                        </td>
                                                        {inTargetSummary(item)}
                                                    </tr>,
                                                    ...(isOpen
                                                        ? item.operations.map((op) => (
                                                              <tr key={op.id} className="sub-row">
                                                                  <td />
                                                                  <td />
                                                                  <td className="sep">{op.subcomponentType || '-'}</td>
                                                                  <td>{op.subcomponentName || '-'}</td>
                                                                  {inTargetCell(op)}
                                                              </tr>
                                                          ))
                                                        : []),
                                                ];
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </details>
                        );
                    })}
                    {actions}
                </div>
            </div>
        </section>
    );
}
