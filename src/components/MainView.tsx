import { useMemo, useState } from 'react';
import { SYSTEM_SOLUTIONS_NOT_ALLOWED_AS_TARGET } from '../dataverse/client';
import { describeScopeShort } from '../logic/scope';
import { countLabel } from '../logic/plural';
import { defaultTableScope, isTable, makeSelection, rowKey } from '../logic/selection';
import type { ComponentSelection, Solution, SourceComponent } from '../types';
import { FilterDropdown } from './FilterDropdown';
import { OpenSolutionButton } from './OpenSolutionButton';
import { SearchableSelect } from './SearchableSelect';

type ManagedFilter = 'all' | 'unmanaged' | 'managed';
type SortColumn = 'name' | 'type' | 'source' | 'managed';

interface Props {
    title: React.ReactNode;
    solutions: Solution[];
    lastLoaded: Date | null;
    loadingSolutions: boolean;
    onLoadSolutions: () => void;
    selectedSourceIds: string[];
    onToggleSource: (solutionId: string) => void;
    targetId: string;
    onTargetChange: (solutionId: string) => void;
    componentsBySolution: Record<string, SourceComponent[]>;
    loadingSourceIds: string[];
    componentErrors: Record<string, string>;
    selection: Record<string, ComponentSelection>;
    onSelectionChange: (next: Record<string, ComponentSelection>) => void;
    onOpenScope: (component: SourceComponent) => void;
    onOpenSolution: (solutionId: string) => void;
    onPreview: () => void;
    previewBusy: boolean;
}

function managedText(value: boolean | null): string {
    return value === null ? '-' : value ? 'Yes' : 'No';
}

function time(date: Date): string {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MainView(props: Props) {
    const { solutions, selectedSourceIds, targetId, selection, componentsBySolution } = props;
    const [managedFilter, setManagedFilter] = useState<ManagedFilter>('all');
    const [solutionSearch, setSolutionSearch] = useState('');
    const [componentSearch, setComponentSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [sourceFilter, setSourceFilter] = useState('');
    const [sort, setSort] = useState<{ column: SortColumn; dir: 1 | -1 } | null>(null);

    const solutionById = useMemo(() => new Map(solutions.map((s) => [s.id, s])), [solutions]);

    const visibleSolutions = useMemo(() => {
        const q = solutionSearch.trim().toLowerCase();
        return solutions.filter((s) => {
            if (managedFilter === 'managed' && !s.isManaged) return false;
            if (managedFilter === 'unmanaged' && s.isManaged) return false;
            return !q || s.friendlyName.toLowerCase().includes(q) || s.uniqueName.toLowerCase().includes(q);
        });
    }, [solutions, managedFilter, solutionSearch]);

    const targetOptions = useMemo(
        () => solutions.filter((s) => !s.isManaged && !SYSTEM_SOLUTIONS_NOT_ALLOWED_AS_TARGET.includes(s.uniqueName) && !selectedSourceIds.includes(s.id)),
        [solutions, selectedSourceIds],
    );

    const allComponents = useMemo(() => selectedSourceIds.flatMap((id) => componentsBySolution[id] ?? []), [selectedSourceIds, componentsBySolution]);

    const scopeText = (c: SourceComponent) => {
        if (!isTable(c)) return '';
        return describeScopeShort(selection[rowKey(c)]?.tableScope ?? defaultTableScope(c));
    };

    const typeOptions = useMemo(() => [...new Set(allComponents.map((c) => c.typeName))].sort((a, b) => a.localeCompare(b)), [allComponents]);

    const visibleComponents = useMemo(() => {
        const q = componentSearch.trim().toLowerCase();
        const filtered = allComponents.filter((c) => {
            if (typeFilter && c.typeName !== typeFilter) return false;
            if (sourceFilter && c.solutionId !== sourceFilter) return false;
            return !q || c.displayName.toLowerCase().includes(q) || c.schemaName.toLowerCase().includes(q);
        });
        if (!sort) return filtered;
        const value = (c: SourceComponent): string => {
            switch (sort.column) {
                case 'name':
                    return c.displayName;
                case 'type':
                    return c.typeName;
                case 'source':
                    return solutionById.get(c.solutionId)?.friendlyName ?? '';
                case 'managed':
                    return managedText(c.isManaged);
            }
        };
        return [...filtered].sort((a, b) => value(a).localeCompare(value(b), undefined, { sensitivity: 'base' }) * sort.dir);
    }, [allComponents, componentSearch, typeFilter, sourceFilter, sort, solutionById]);

    const selectedCount = Object.keys(selection).length;
    const allVisibleSelected = visibleComponents.length > 0 && visibleComponents.every((c) => selection[rowKey(c)]);

    const selectionSummary = useMemo(() => {
        const counts = new Map<string, number>();
        for (const s of Object.values(selection)) {
            counts.set(s.component.typeName, (counts.get(s.component.typeName) ?? 0) + 1);
        }
        return [...counts.entries()].map(([type, n]) => countLabel(n, type.toLowerCase()));
    }, [selection]);

    const toggleComponent = (c: SourceComponent) => {
        const key = rowKey(c);
        const next = { ...selection };
        if (next[key]) {
            delete next[key];
        } else {
            next[key] = makeSelection(c);
        }
        props.onSelectionChange(next);
    };

    const selectVisible = (select: boolean) => {
        const next = { ...selection };
        for (const c of visibleComponents) {
            const key = rowKey(c);
            if (select && !next[key]) next[key] = makeSelection(c);
            if (!select) delete next[key];
        }
        props.onSelectionChange(next);
    };

    const toggleSort = (column: SortColumn) => {
        setSort((prev) => (prev?.column === column ? { column, dir: prev.dir === 1 ? -1 : 1 } : { column, dir: 1 }));
    };

    const sortHeader = (column: SortColumn, text: string, title: string) => (
        <th className="sort" onClick={() => toggleSort(column)} title={title}>
            {text} <span className="mut">{sort?.column === column ? (sort.dir === 1 ? '▲' : '▼') : '↕'}</span>
        </th>
    );

    const target = solutionById.get(targetId);
    const loadingComponents = props.loadingSourceIds.length > 0;
    const canPreview = selectedCount > 0 && !!target && !loadingComponents && !props.previewBusy;

    return (
        <section className="main-view">
            <div className="f">
                <div className="t">{props.title}</div>
                <div className="b">
                    <div className="row">
                        <button className="btn pri" onClick={props.onLoadSolutions} disabled={props.loadingSolutions}>
                            {props.loadingSolutions ? '⟳ Loading…' : '⟳ Load solutions'}
                        </button>
                        <span className="mut">{props.lastLoaded ? `Last loaded: ${time(props.lastLoaded)}` : 'Solutions not loaded yet'}</span>
                    </div>
                    <div className="cols main-cols">
                        <div className="p panel">
                            <div>
                                <b>Source solutions</b> <span className="mut">(1..n)</span>
                            </div>
                            <div className="row" style={{ margin: '6px 0' }}>
                                Type:
                                {(['all', 'unmanaged', 'managed'] as const).map((f) => (
                                    <button key={f} className={`btn${managedFilter === f ? ' pri' : ''}`} onClick={() => setManagedFilter(f)}>
                                        {f === 'all' ? 'All' : f === 'unmanaged' ? 'Unmanaged' : 'Managed'}
                                    </button>
                                ))}
                            </div>
                            <input className="in" style={{ width: '100%' }} placeholder="🔍 Search solutions…" value={solutionSearch} onChange={(e) => setSolutionSearch(e.target.value)} />
                            <div className="solution-list">
                                {visibleSolutions.length === 0 && <div className="mut">{solutions.length === 0 ? 'Click Load solutions.' : 'No solutions match.'}</div>}
                                {visibleSolutions.map((s) => {
                                    const isTarget = s.id === targetId;
                                    return (
                                        <div key={s.id} className={`solution-item${isTarget ? ' disabled' : ''}`} title={isTarget ? 'Selected as target solution' : undefined}>
                                            <label>
                                                <input type="checkbox" checked={selectedSourceIds.includes(s.id)} disabled={isTarget} onChange={() => props.onToggleSource(s.id)} />
                                                {s.friendlyName}
                                            </label>
                                            <span className="tag">{s.isManaged ? 'Managed' : 'Unmanaged'}</span>
                                            <span className="nowrap">
                                                {s.version && <span className="mut">{s.version}</span>} <OpenSolutionButton onClick={() => props.onOpenSolution(s.id)} />
                                            </span>
                                            {props.loadingSourceIds.includes(s.id) && <span className="mut">loading…</span>}
                                            {props.componentErrors[s.id] && <span className="er" title={props.componentErrors[s.id]}>✖ load failed</span>}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="p panel">
                            <div>
                                <b>Target solution</b> <span className="mut">(unmanaged only)</span>
                            </div>
                            <div className="target-row">
                                <SearchableSelect
                                    value={targetId}
                                    placeholder="🔍 Search target solution…"
                                    onChange={props.onTargetChange}
                                    options={targetOptions.map((s) => ({ value: s.id, label: `${s.friendlyName} (${s.version})` }))}
                                />
                                {target && <OpenSolutionButton onClick={() => props.onOpenSolution(target.id)} />}
                            </div>
                        </div>
                        <div className="p panel components-panel">
                            <div>
                                <b>Components</b>{' '}
                            <span className="mut">
                                - {selectedSourceIds.length} source{selectedSourceIds.length === 1 ? '' : 's'}, {allComponents.length} components
                                {loadingComponents ? ' (loading…)' : ''}
                            </span>
                            </div>
                            <div className="row" style={{ margin: '6px 0' }}>
                                <input className="in" placeholder="🔍 Search name / schema name…" value={componentSearch} onChange={(e) => setComponentSearch(e.target.value)} />
                                <FilterDropdown
                                    label="Type"
                                    value={typeFilter}
                                    onChange={setTypeFilter}
                                    options={[{ value: '', label: 'All' }, ...typeOptions.map((t) => ({ value: t, label: t }))]}
                                />
                                <FilterDropdown
                                    label="Source"
                                    value={sourceFilter}
                                    onChange={setSourceFilter}
                                    options={[{ value: '', label: 'All' }, ...selectedSourceIds.map((id) => ({ value: id, label: solutionById.get(id)?.friendlyName ?? id }))]}
                                />
                                <button className="btn" onClick={() => selectVisible(true)} disabled={visibleComponents.length === 0}>
                                    Select all visible
                                </button>
                                <button className="btn" onClick={() => props.onSelectionChange({})} disabled={selectedCount === 0}>
                                    Clear
                                </button>
                            </div>
                            <div className="scroll table-scroll">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>
                                                <input
                                                    type="checkbox"
                                                    aria-label="Select all visible"
                                                    checked={allVisibleSelected}
                                                    disabled={visibleComponents.length === 0}
                                                    onChange={() => selectVisible(!allVisibleSelected)}
                                                />
                                            </th>
                                            {sortHeader('name', 'Display name', 'Sort by display name')}
                                            {sortHeader('type', 'Type', 'Sort by type')}
                                            {sortHeader('source', 'Source', 'Sort by source')}
                                            {sortHeader('managed', 'Managed', 'Sort by managed status')}
                                            <th>Scope</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visibleComponents.map((c) => {
                                            const key = rowKey(c);
                                            return (
                                                <tr key={key}>
                                                    <td>
                                                        <input type="checkbox" checked={!!selection[key]} onChange={() => toggleComponent(c)} aria-label={`Select ${c.displayName}`} />
                                                    </td>
                                                    <td title={c.schemaName || undefined}>{c.displayName}</td>
                                                    <td>{c.typeName}</td>
                                                    <td>{solutionById.get(c.solutionId)?.friendlyName}</td>
                                                    <td>{managedText(c.isManaged)}</td>
                                                    <td>
                                                        {isTable(c) && (
                                                            <button className="btn" onClick={() => props.onOpenScope(c)} title="Choose table subcomponents">
                                                                ⚙ {scopeText(c)}
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {visibleComponents.length === 0 && (
                                            <tr>
                                                <td colSpan={6} className="mut">
                                                    {selectedSourceIds.length === 0 ? 'Select at least one source solution.' : loadingComponents ? 'Loading components…' : 'No components match.'}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                    <div className="row between bottom-row">
                        <div className="selection-summary">
                            <span className="mut">{selectedCount} selected</span>
                            {selectionSummary.length > 0 && (
                                <ul>
                                    {selectionSummary.map((line) => (
                                        <li key={line}>{line}</li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <span
                            className="preview-wrap"
                            title={loadingComponents ? 'Loading solution components, please wait…' : !target ? 'Select a target solution' : undefined}
                        >
                            <button className="btn pri" onClick={props.onPreview} disabled={!canPreview}>
                                {(loadingComponents || props.previewBusy) && <span className="spinner" aria-hidden="true" />}
                                {props.previewBusy ? 'Preparing preview…' : 'Preview transfer →'}
                            </button>
                        </span>
                    </div>
                </div>
            </div>
        </section>
    );
}
