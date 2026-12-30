import { STATUS_LABELS, outcomeText, summarize } from '../logic/report';
import type { OperationResult, OperationStatus } from '../types';

interface Props {
    results: OperationResult[];
    cancelled: boolean;
    finishedAt: Date;
    solutionName: (id: string) => string;
    onCopy: () => void;
    onOpenTarget: () => void;
    onClose: () => void;
}

const STATUS_STYLE: Record<OperationStatus, { icon: string; className: string }> = {
    added: { icon: '✔', className: 'ok' },
    skipped: { icon: '↷', className: 'wa' },
    failed: { icon: '✖', className: 'er' },
    notProcessed: { icon: '⊘', className: 'mut' },
};

export function ReportView({ results, cancelled, finishedAt, solutionName, onCopy, onOpenTarget, onClose }: Props) {
    const s = summarize(results);

    const actions = (
        <div className="row end">
            <button className="btn" onClick={onCopy}>
                Copy report
            </button>
            <button className="btn" onClick={onOpenTarget}>
                ↗ Open target solution
            </button>
            <button className="btn pri" onClick={onClose}>
                Close
            </button>
        </div>
    );

    return (
        <section>
            <div className="f">
                <div className="t">
                    <span>Transfer finished - {outcomeText(results, cancelled)}</span>
                    <span className="mut">{finishedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className="b">
                    <div className="row between report-head">
                        <div className="row">
                            <span className="ok">✔ Added {s.added}</span>
                            <span className="wa">↷ Skipped {s.skipped}</span>
                            <span className="er">✖ Failed {s.failed}</span>
                            <span className="mut">
                                ⊘ Not processed {s.notProcessed}
                                {cancelled && s.notProcessed > 0 ? ' (cancelled)' : ''}
                            </span>
                        </div>
                        {actions}
                    </div>
                    <div className="scroll">
                        <table className="grouped">
                            <thead>
                                <tr>
                                    <th rowSpan={2}>Status</th>
                                    <th colSpan={2} className="group sep">
                                        Component
                                    </th>
                                    <th colSpan={2} className="group sep">
                                        Subcomponent
                                    </th>
                                    <th rowSpan={2} className="sep">
                                        Source
                                    </th>
                                    <th rowSpan={2}>Details</th>
                                </tr>
                                <tr>
                                    <th className="sep">Type</th>
                                    <th>Name</th>
                                    <th className="sep">Type</th>
                                    <th>Name</th>
                                </tr>
                            </thead>
                            <tbody>
                                {results.map((r) => {
                                    const style = STATUS_STYLE[r.status];
                                    const op = r.operation;
                                    return (
                                        <tr key={op.id}>
                                            <td className={`${style.className} nowrap`}>
                                                {style.icon} {STATUS_LABELS[r.status]}
                                            </td>
                                            <td className="sep">{op.typeName}</td>
                                            <td>{op.componentName}</td>
                                            <td className="sep">{op.subcomponentType || '-'}</td>
                                            <td>{op.subcomponentName || '-'}</td>
                                            <td className="sep">{solutionName(op.sourceSolutionId)}</td>
                                            <td>{r.message ?? ''}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    {actions}
                </div>
            </div>
        </section>
    );
}
