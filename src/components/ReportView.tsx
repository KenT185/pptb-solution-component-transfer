import { STATUS_LABELS, operationLabel, outcomeText, summarize } from '../logic/report';
import type { OperationResult, OperationStatus } from '../types';

interface Props {
    results: OperationResult[];
    cancelled: boolean;
    finishedAt: Date;
    solutionName: (id: string) => string;
    onCopy: () => void;
    onOpenTarget: () => void;
    onNewTransfer: () => void;
}

const STATUS_STYLE: Record<OperationStatus, { icon: string; className: string }> = {
    added: { icon: '✔', className: 'ok' },
    skipped: { icon: '↷', className: 'wa' },
    failed: { icon: '✖', className: 'er' },
    notProcessed: { icon: '⊘', className: 'mut' },
};

export function ReportView({ results, cancelled, finishedAt, solutionName, onCopy, onOpenTarget, onNewTransfer }: Props) {
    const s = summarize(results);

    return (
        <section>
            <div className="f">
                <div className="t">
                    <span>Transfer finished - {outcomeText(results, cancelled)}</span>
                    <span className="mut">{finishedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className="b">
                    <div className="row">
                        <span className="ok">✔ Added {s.added}</span>
                        <span className="wa">↷ Skipped {s.skipped}</span>
                        <span className="er">✖ Failed {s.failed}</span>
                        <span className="mut">
                            ⊘ Not processed {s.notProcessed}
                            {cancelled && s.notProcessed > 0 ? ' (cancelled)' : ''}
                        </span>
                    </div>
                    <div className="scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Status</th>
                                    <th>Component</th>
                                    <th>Source</th>
                                    <th>Details</th>
                                </tr>
                            </thead>
                            <tbody>
                                {results.map((r) => {
                                    const style = STATUS_STYLE[r.status];
                                    return (
                                        <tr key={r.operation.id}>
                                            <td className={`${style.className} nowrap`}>
                                                {style.icon} {STATUS_LABELS[r.status]}
                                            </td>
                                            <td>{operationLabel(r)}</td>
                                            <td>{solutionName(r.operation.sourceSolutionId)}</td>
                                            <td>{r.message ?? ''}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="row end">
                        <button className="btn" onClick={onCopy}>
                            Copy report
                        </button>
                        <button className="btn" onClick={onOpenTarget}>
                            ↗ Open target solution
                        </button>
                        <button className="btn pri" onClick={onNewTransfer}>
                            New transfer
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
