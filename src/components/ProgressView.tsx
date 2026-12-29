import type { ProgressState } from '../types';

interface Props {
    progress: ProgressState;
    cancelRequested: boolean;
    onCancel: () => void;
}

export function ProgressView({ progress, cancelRequested, onCancel }: Props) {
    const percent = progress.total === 0 ? 100 : Math.round((progress.processed / progress.total) * 100);
    const remaining = progress.total - progress.processed;
    const current = progress.current;

    return (
        <section>
            <div className="f">
                <div className="t">
                    <span>Transferring…</span>
                </div>
                <div className="b">
                    <div className="row between">
                        <span>
                            {progress.processed} / {progress.total} operations ({percent}%)
                        </span>
                        {current && (
                            <span className="mut">
                                Current: {current.componentName}
                                {current.detail ? ` - ${current.detail}` : ''}
                            </span>
                        )}
                    </div>
                    <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={`${percent} percent`}>
                        <div style={{ width: `${percent}%` }} />
                    </div>
                    <div className="row">
                        <span className="ok">✔ Added {progress.added}</span>
                        <span className="wa">↷ Skipped {progress.skipped}</span>
                        <span className="er">✖ Failed {progress.failed}</span>
                        <span className="mut">… Remaining {remaining}</span>
                    </div>
                    <div className="row end">
                        <button className="btn dng" onClick={onCancel} disabled={cancelRequested}>
                            {cancelRequested ? '■ Cancelling…' : '■ Cancel operation'}
                        </button>
                    </div>
                    <div className="mut">Cancel operation stops further requests but already added components stay in target</div>
                </div>
            </div>
        </section>
    );
}
