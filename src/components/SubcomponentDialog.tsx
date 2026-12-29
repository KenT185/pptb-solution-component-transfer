import { useEffect, useMemo, useState } from 'react';
import { loadTableSubcomponents } from '../dataverse/client';
import { describeError } from '../logic/executor';
import { CATEGORY_ORDER, CATEGORY_TITLES } from '../logic/scope';
import type { SourceComponent, SubCategory, SubcomponentRef, TableScope } from '../types';

interface Props {
    component: SourceComponent;
    initialScope: TableScope;
    onCancel: () => void;
    onApply: (scope: TableScope) => void;
}

const OPEN_BY_DEFAULT: SubCategory[] = ['columns', 'relationships'];

export function SubcomponentDialog({ component, initialScope, onCancel, onApply }: Props) {
    const [mode, setMode] = useState(initialScope.mode);
    const [includeMetadata, setIncludeMetadata] = useState(initialScope.includeMetadata);
    const [selected, setSelected] = useState(() => new Map(initialScope.subcomponents.map((s) => [s.key, s])));
    const [filter, setFilter] = useState('');
    const [groups, setGroups] = useState<Record<SubCategory, SubcomponentRef[]> | null>(null);
    const [loadErrors, setLoadErrors] = useState<string[]>([]);
    const [fatalError, setFatalError] = useState<string | null>(null);
    const [initialSubcomponents] = useState(initialScope.subcomponents);

    useEffect(() => {
        let active = true;
        loadTableSubcomponents(component.objectId)
            .then((result) => {
                if (!active) return;
                const merged = { ...result.groups };
                for (const sub of [...component.subcomponents, ...initialSubcomponents]) {
                    if (!merged[sub.category].some((s) => s.key === sub.key)) {
                        merged[sub.category] = [...merged[sub.category], sub];
                    }
                }
                setGroups(merged);
                setLoadErrors(result.errors);
            })
            .catch((error) => {
                console.error('Failed to load table subcomponents', error);
                if (active) setFatalError(describeError(error));
            });
        return () => {
            active = false;
        };
    }, [component, initialSubcomponents]);

    const sourceKeys = useMemo(() => new Set(component.subcomponents.map((s) => s.key)), [component]);

    const toggle = (sub: SubcomponentRef) => {
        setSelected((prev) => {
            const next = new Map(prev);
            if (next.has(sub.key)) next.delete(sub.key);
            else next.set(sub.key, sub);
            return next;
        });
    };

    const q = filter.trim().toLowerCase();
    const isAll = mode === 'all';

    return (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={`${component.displayName} - scope`}>
            <div className="f dialog">
                <div className="t">
                    <span>{component.displayName} - scope</span>
                    <button className="close-x" onClick={onCancel} aria-label="Close">
                        ✕
                    </button>
                </div>
                <div className="b">
                    <label className={isAll ? 'disabled-block' : undefined}>
                        <input type="checkbox" checked={isAll || includeMetadata} onChange={(e) => setIncludeMetadata(e.target.checked)} disabled={isAll} />{' '}
                        <b>Include table metadata</b> <span className="mut">(table properties; default on)</span>
                    </label>
                    <div className="row">
                        <button className={`btn${!isAll ? ' pri' : ''}`} onClick={() => setMode('selected')}>
                            Selected subcomponents
                        </button>
                        <button className={`btn${isAll ? ' pri' : ''}`} onClick={() => setMode('all')}>
                            All subcomponents
                        </button>
                    </div>
                    <input className="in" placeholder="🔍 Filter…" value={filter} onChange={(e) => setFilter(e.target.value)} disabled={isAll} />
                    {fatalError && <div className="er">✖ Could not load table subcomponents: {fatalError}</div>}
                    {!groups && !fatalError && <div className="mut">Loading subcomponents…</div>}
                    {loadErrors.length > 0 && <div className="wa">⚠ Could not load: {loadErrors.join(', ')}</div>}
                    {groups && (
                        <div className={isAll ? 'disabled-block' : undefined}>
                            {CATEGORY_ORDER.filter((c) => c !== 'other' || groups.other.length > 0).map((category) => {
                                const items = groups[category];
                                const visible = items.filter((s) => !q || s.name.toLowerCase().includes(q));
                                const selectedCount = items.filter((s) => selected.has(s.key)).length;
                                return (
                                    <details key={category} open={OPEN_BY_DEFAULT.includes(category) || selectedCount > 0 || (q !== '' && visible.length > 0)}>
                                        <summary>
                                            {CATEGORY_TITLES[category]} ({selectedCount}/{items.length})
                                        </summary>
                                        <div className="sub-list">
                                            {visible.length === 0 && <span className="mut">-</span>}
                                            {visible.map((s) => (
                                                <label key={s.key} title={sourceKeys.has(s.key) ? 'In source solution' : undefined}>
                                                    <input type="checkbox" checked={selected.has(s.key)} onChange={() => toggle(s)} />
                                                    {s.name}
                                                </label>
                                            ))}
                                        </div>
                                    </details>
                                );
                            })}
                        </div>
                    )}
                    <div className="row end">
                        <button className="btn" onClick={onCancel}>
                            Cancel
                        </button>
                        <button
                            className="btn pri"
                            onClick={() =>
                                onApply(isAll ? { mode: 'all', includeMetadata: true, subcomponents: [] } : { mode: 'selected', includeMetadata, subcomponents: [...selected.values()] })
                            }
                        >
                            Apply
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
