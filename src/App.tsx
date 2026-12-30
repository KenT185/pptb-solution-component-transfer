import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MainView } from './components/MainView';
import { PreviewView } from './components/PreviewView';
import { ProgressView } from './components/ProgressView';
import { ReportView } from './components/ReportView';
import { SubcomponentDialog } from './components/SubcomponentDialog';
import { Toast, type ToastMessage } from './components/Toast';
import {
    addSolutionComponent,
    clearMetadataCache,
    getEnvironmentId,
    loadSolutionComponents,
    loadSolutions,
    loadTargetState,
    solutionUrl,
} from './dataverse/client';
import { describeError, executePlan } from './logic/executor';
import { buildTransferPlan } from './logic/planner';
import { formatReport, outcomeText, summarize } from './logic/report';
import { defaultTableScope, makeSelection, rowKey } from './logic/selection';
import type { ComponentSelection, OperationResult, ProgressState, Solution, SourceComponent, TransferPlan } from './types';

type Screen = 'main' | 'preview' | 'progress' | 'report';
type Connection = ToolBoxAPI.Connection;

function notify(title: string, body: string, type: 'info' | 'success' | 'warning' | 'error', duration = 5000) {
    window.toolboxAPI.utils.showNotification({ title, body, type, duration }).catch((e) => console.error('Notification failed', e));
}

function hostOf(url: string): string {
    try {
        return new URL(url).host;
    } catch {
        return url;
    }
}

async function applyTheme() {
    try {
        document.documentElement.dataset.theme = await window.toolboxAPI.utils.getCurrentTheme();
    } catch (error) {
        console.warn('Could not read theme', error);
    }
}

export default function App() {
    if (!window.toolboxAPI || !window.dataverseAPI) {
        return <div className="center-msg">Open this tool inside Power Platform ToolBox.</div>;
    }
    return <Tool />;
}

function Tool() {
    const [connection, setConnection] = useState<Connection | null>(null);
    const [environmentId, setEnvironmentId] = useState<string | null>(null);
    const [screen, setScreen] = useState<Screen>('main');

    const [solutions, setSolutions] = useState<Solution[]>([]);
    const [lastLoaded, setLastLoaded] = useState<Date | null>(null);
    const [loadingSolutions, setLoadingSolutions] = useState(false);
    const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
    const [targetId, setTargetId] = useState('');
    const [componentsBySolution, setComponentsBySolution] = useState<Record<string, SourceComponent[]>>({});
    const [loadingSourceIds, setLoadingSourceIds] = useState<string[]>([]);
    const [componentErrors, setComponentErrors] = useState<Record<string, string>>({});
    const [selection, setSelection] = useState<Record<string, ComponentSelection>>({});
    const [scopeDialog, setScopeDialog] = useState<SourceComponent | null>(null);

    const [previewBusy, setPreviewBusy] = useState(false);
    const [plan, setPlan] = useState<TransferPlan | null>(null);
    const [previewAt, setPreviewAt] = useState<Date | null>(null);
    const previewConnectionId = useRef<string | null>(null);

    const [starting, setStarting] = useState(false);
    const [progress, setProgress] = useState<ProgressState>({ total: 0, processed: 0, added: 0, skipped: 0, failed: 0 });
    const [cancelRequested, setCancelRequested] = useState(false);
    const cancelReason = useRef<string | null>(null);
    const running = useRef(false);
    const [results, setResults] = useState<OperationResult[]>([]);
    const [cancelled, setCancelled] = useState(false);
    const [finishedAt, setFinishedAt] = useState<Date | null>(null);
    const [reportTargetId, setReportTargetId] = useState('');
    const [toast, setToast] = useState<ToastMessage | null>(null);
    const toastTimer = useRef<number | undefined>(undefined);

    const showToast = useCallback((text: string, type: ToastMessage['type']) => {
        window.clearTimeout(toastTimer.current);
        setToast({ id: Date.now(), text, type });
        toastTimer.current = window.setTimeout(() => setToast(null), 3000);
    }, []);

    useEffect(() => () => window.clearTimeout(toastTimer.current), []);

    const connectionId = useRef<string | null | undefined>(undefined);
    // Bumped on every Load solutions / connection change so late responses from an older load are ignored.
    const loadGeneration = useRef(0);
    const selectedSourcesRef = useRef<string[]>([]);
    selectedSourcesRef.current = selectedSourceIds;

    const selectAllOf = useCallback((components: SourceComponent[]) => {
        setSelection((prev) => {
            const next = { ...prev };
            for (const c of components) {
                const key = rowKey(c);
                if (!next[key]) next[key] = makeSelection(c);
            }
            return next;
        });
    }, []);

    const solutionById = useMemo(() => new Map(solutions.map((s) => [s.id, s])), [solutions]);
    const solutionName = useCallback((id: string) => solutionById.get(id)?.friendlyName ?? id, [solutionById]);

    const resetData = useCallback(() => {
        loadGeneration.current++;
        clearMetadataCache();
        setSolutions([]);
        setLastLoaded(null);
        setSelectedSourceIds([]);
        setTargetId('');
        setComponentsBySolution({});
        setLoadingSourceIds([]);
        setComponentErrors({});
        setSelection({});
        setScopeDialog(null);
        setPlan(null);
        setScreen((s) => (s === 'preview' ? 'main' : s));
    }, []);

    const refreshConnection = useCallback(async () => {
        try {
            const conn = await window.toolboxAPI.connections.getActiveConnection();
            const newId = conn?.id ?? null;
            if (connectionId.current === newId) {
                setConnection(conn);
                return;
            }
            const isInitial = connectionId.current === undefined;
            connectionId.current = newId;
            setConnection(conn);
            setEnvironmentId(conn ? await getEnvironmentId() : null);
            if (isInitial) return;
            if (running.current) {
                cancelReason.current = 'Stopped: the active connection changed';
                setCancelRequested(true);
                notify('Connection changed', 'The transfer is being stopped because the active connection changed.', 'warning', 0);
            } else {
                resetData();
                notify('Connection changed', 'Loaded solutions were cleared. Click Load solutions to continue.', 'warning');
            }
        } catch (error) {
            console.error('Failed to read the active connection', error);
        }
    }, [resetData]);

    useEffect(() => {
        void applyTheme();
        void refreshConnection();
        const handler = (_event: unknown, payload: ToolBoxAPI.ToolBoxEventPayload) => {
            try {
                if (payload.event.startsWith('connection:')) {
                    void refreshConnection();
                } else if (payload.event === 'settings:updated') {
                    void applyTheme();
                }
            } catch (error) {
                console.error('Event handler failed', error);
            }
        };
        window.toolboxAPI.events.on(handler);
        return () => window.toolboxAPI.events.off(handler);
    }, [refreshConnection]);

    const loadComponents = useCallback(async (solutionId: string, generation: number) => {
        setLoadingSourceIds((prev) => [...prev, solutionId]);
        setComponentErrors((prev) => {
            const next = { ...prev };
            delete next[solutionId];
            return next;
        });
        try {
            const components = await loadSolutionComponents(solutionId);
            if (generation !== loadGeneration.current) return;
            setComponentsBySolution((prev) => ({ ...prev, [solutionId]: components }));
            if (selectedSourcesRef.current.includes(solutionId)) {
                selectAllOf(components);
            }
        } catch (error) {
            console.error('Failed to load solution components', error);
            if (generation !== loadGeneration.current) return;
            setComponentErrors((prev) => ({ ...prev, [solutionId]: describeError(error) }));
            notify('Could not load components', describeError(error), 'error');
        } finally {
            if (generation === loadGeneration.current) {
                setLoadingSourceIds((prev) => prev.filter((id) => id !== solutionId));
            }
        }
    }, [selectAllOf]);

    const handleLoadSolutions = async () => {
        if (!connection) {
            notify('No connection', 'Connect to a Dataverse environment in Power Platform ToolBox first.', 'warning');
            return;
        }
        setLoadingSolutions(true);
        const generation = ++loadGeneration.current;
        clearMetadataCache();
        try {
            const loaded = await loadSolutions();
            if (generation !== loadGeneration.current) return;
            const ids = new Set(loaded.map((s) => s.id));
            const keptSources = selectedSourceIds.filter((id) => ids.has(id));
            setSolutions(loaded);
            setLastLoaded(new Date());
            setSelectedSourceIds(keptSources);
            setTargetId((prev) => (ids.has(prev) ? prev : ''));
            setComponentsBySolution({});
            setComponentErrors({});
            setLoadingSourceIds([]);
            setSelection({});
            keptSources.forEach((id) => void loadComponents(id, generation));
        } catch (error) {
            console.error('Failed to load solutions', error);
            notify('Could not load solutions', describeError(error), 'error');
        } finally {
            setLoadingSolutions(false);
        }
    };

    const handleToggleSource = (solutionId: string) => {
        if (selectedSourceIds.includes(solutionId)) {
            setSelectedSourceIds((prev) => prev.filter((id) => id !== solutionId));
            setSelection((prev) => Object.fromEntries(Object.entries(prev).filter(([, s]) => s.component.solutionId !== solutionId)));
            return;
        }
        setSelectedSourceIds((prev) => [...prev, solutionId]);
        selectedSourcesRef.current = [...selectedSourcesRef.current, solutionId];
        const cached = componentsBySolution[solutionId];
        if (cached) {
            selectAllOf(cached);
        } else if (!loadingSourceIds.includes(solutionId)) {
            void loadComponents(solutionId, loadGeneration.current);
        }
    };

    const handleOpenSolution = (solutionId: string) => {
        if (!connection) return;
        window.toolboxAPI.utils
            .openInConnectionBrowser(solutionUrl(environmentId, connection.url, solutionId))
            .catch((error) => notify('Could not open solution', describeError(error), 'error'));
    };

    const handlePreview = async () => {
        const target = solutionById.get(targetId);
        if (!target) return;
        setPreviewBusy(true);
        try {
            const conn = await window.toolboxAPI.connections.getActiveConnection();
            if (!conn || conn.id !== connectionId.current) {
                await refreshConnection();
                return;
            }
            const targetState = await loadTargetState(target.id);
            setPlan(buildTransferPlan(Object.values(selection), selectedSourceIds, targetState));
            setPreviewAt(new Date());
            previewConnectionId.current = conn.id;
            setScreen('preview');
        } catch (error) {
            console.error('Preview failed', error);
            notify('Could not prepare preview', describeError(error), 'error');
        } finally {
            setPreviewBusy(false);
        }
    };

    const handleStart = async () => {
        const target = solutionById.get(targetId);
        if (!plan || !target) return;
        setStarting(true);
        try {
            const conn = await window.toolboxAPI.connections.getActiveConnection();
            if (!conn || conn.id !== previewConnectionId.current) {
                notify('Connection changed', 'The active connection is different from the one used for the preview. Prepare the preview again.', 'warning', 0);
                await refreshConnection();
                setPlan(null);
                setScreen('main');
                return;
            }
        } catch (error) {
            notify('Could not verify connection', describeError(error), 'error');
            return;
        } finally {
            setStarting(false);
        }

        cancelReason.current = null;
        setCancelRequested(false);
        running.current = true;
        setScreen('progress');
        let preventing = false;
        try {
            preventing = await window.toolboxAPI.preventClose().catch(() => false);
            const outcome = await executePlan(plan.operations, (op) => addSolutionComponent(op, target.uniqueName), {
                cancelReason: () => cancelReason.current,
                onProgress: setProgress,
            });
            const done = new Date();
            setResults(outcome.results);
            setCancelled(outcome.cancelled);
            setFinishedAt(done);
            setReportTargetId(target.id);
            // Clear the selection so the same transfer is not started again by accident.
            setSelectedSourceIds([]);
            selectedSourcesRef.current = [];
            setTargetId('');
            setSelection({});
            setComponentsBySolution({});
            setComponentErrors({});
            setScreen('report');
            const s = summarize(outcome.results);
            const outcomeLabel = outcomeText(outcome.results, outcome.cancelled);
            notify(
                `Transfer finished - ${outcomeLabel}`,
                `Added ${s.added}, skipped ${s.skipped}, failed ${s.failed}, not processed ${s.notProcessed}.`,
                outcomeLabel === 'successful' ? 'success' : s.added > 0 ? 'warning' : 'error',
            );
        } catch (error) {
            console.error('Transfer failed', error);
            notify('Transfer failed', describeError(error), 'error', 0);
            setScreen('preview');
        } finally {
            running.current = false;
            if (preventing) {
                await window.toolboxAPI.releasePreventClose().catch((e) => console.error('releasePreventClose failed', e));
            }
        }
    };

    const handleCancel = () => {
        cancelReason.current = 'Cancelled by user';
        setCancelRequested(true);
    };

    const handleCopyReport = () => {
        const target = solutionById.get(reportTargetId);
        const text = formatReport(results, {
            environment: connection ? `${connection.name} (${hostOf(connection.url)})` : '-',
            target: target?.friendlyName ?? reportTargetId,
            finishedAt: finishedAt ?? new Date(),
            cancelled,
            solutionName,
        });
        window.toolboxAPI.utils
            .copyToClipboard(text)
            .then(() => showToast('Report copied to your clipboard', 'success'))
            .catch((error) => {
                console.error('Copy report failed', error);
                showToast('Could not copy the report to your clipboard', 'error');
            });
    };

    const handleCloseReport = () => {
        setSelection({});
        setPlan(null);
        setResults([]);
        setCancelled(false);
        setFinishedAt(null);
        setScreen('main');
    };

    const target = solutionById.get(targetId);
    const title = (
        <>
            <span>Solution Component Transfer</span>
            <span className="mut">{connection ? `🔌 ${connection.name} · ${hostOf(connection.url)}` : '🔌 Not connected'}</span>
        </>
    );

    return (
        <div className="w">
            {screen === 'main' && (
                <MainView
                    title={title}
                    solutions={solutions}
                    lastLoaded={lastLoaded}
                    loadingSolutions={loadingSolutions}
                    onLoadSolutions={handleLoadSolutions}
                    selectedSourceIds={selectedSourceIds}
                    onToggleSource={handleToggleSource}
                    targetId={targetId}
                    onTargetChange={setTargetId}
                    componentsBySolution={componentsBySolution}
                    loadingSourceIds={loadingSourceIds}
                    componentErrors={componentErrors}
                    selection={selection}
                    onSelectionChange={setSelection}
                    onOpenScope={setScopeDialog}
                    onOpenSolution={handleOpenSolution}
                    onPreview={handlePreview}
                    previewBusy={previewBusy}
                />
            )}
            {screen === 'preview' && plan && target && previewAt && (
                <PreviewView
                    plan={plan}
                    environmentName={connection?.name ?? '-'}
                    environmentHost={connection ? hostOf(connection.url) : '-'}
                    sourceSolutionIds={selectedSourceIds.filter((id) => Object.values(selection).some((s) => s.component.solutionId === id))}
                    target={target}
                    solutionName={solutionName}
                    solutionById={(id) => solutionById.get(id)}
                    refreshedAt={previewAt}
                    starting={starting}
                    onBack={() => setScreen('main')}
                    onStart={handleStart}
                />
            )}
            {screen === 'progress' && <ProgressView progress={progress} cancelRequested={cancelRequested} onCancel={handleCancel} />}
            {screen === 'report' && finishedAt && (
                <ReportView
                    results={results}
                    cancelled={cancelled}
                    finishedAt={finishedAt}
                    solutionName={solutionName}
                    onCopy={handleCopyReport}
                    onOpenTarget={() => reportTargetId && handleOpenSolution(reportTargetId)}
                    onClose={handleCloseReport}
                />
            )}
            {scopeDialog && (
                <SubcomponentDialog
                    component={scopeDialog}
                    initialScope={selection[rowKey(scopeDialog)]?.tableScope ?? defaultTableScope(scopeDialog)}
                    onCancel={() => setScopeDialog(null)}
                    onApply={(scope) => {
                        setSelection((prev) => ({ ...prev, [rowKey(scopeDialog)]: makeSelection(scopeDialog, scope) }));
                        setScopeDialog(null);
                    }}
                />
            )}
            <Toast toast={toast} />
        </div>
    );
}
