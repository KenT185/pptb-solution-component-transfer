export function OpenSolutionButton({ onClick }: { onClick: () => void }) {
    return (
        <button type="button" className="open" title="Open Solution in Power Apps" aria-label="Open Solution in Power Apps" onClick={onClick}>
            ↗
        </button>
    );
}
