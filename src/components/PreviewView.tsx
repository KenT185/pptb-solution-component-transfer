import type { Solution, TransferPlan } from '../types';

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

export function PreviewView({ plan, environmentName, environmentHost, sourceSolutionIds, target, solutionName, solutionById, refreshedAt, starting, onBack, onStart }: Props) {
    const runnable = plan.operations.filter((o) => !o.skipReason).length;

    return (
        <section>
            <div className="f">
                <div className="t">
                    <span>Preview transfer</span>
                    <span className="mut">refreshed {refreshedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className="b">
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
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Component</th>
                                                <th>Type</th>
                                                <th>Scope</th>
                                                <th>In target?</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {group.items.map((item) => (
                                                <tr key={item.key}>
                                                    <td>
                                                        {item.componentName}
                                                        {item.alsoInSolutionIds.length > 0 && (
                                                            <span className="mut"> (also in {item.alsoInSolutionIds.map(solutionName).join(', ')})</span>
                                                        )}
                                                    </td>
                                                    <td>{item.typeName}</td>
                                                    <td>{item.scopeText}</td>
                                                    <td className={item.inTargetStatus === 'new' ? undefined : 'wa'}>
                                                        {item.inTargetStatus === 'new' ? item.inTargetText : `⚠ ${item.inTargetText}`}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </details>
                        );
                    })}
                    <div className="row between">
                        <button className="btn" onClick={onBack} disabled={starting}>
                            ← Back
                        </button>
                        <button className="btn pri" onClick={onStart} disabled={starting || runnable === 0} title={runnable === 0 ? 'Everything is already in the target solution' : undefined}>
                            Start transfer
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
