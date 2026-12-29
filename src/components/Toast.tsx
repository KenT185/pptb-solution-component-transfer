export interface ToastMessage {
    id: number;
    text: string;
    type: 'success' | 'error';
}

/** Small floating message inside the tool that hides itself (no host popup). */
export function Toast({ toast }: { toast: ToastMessage | null }) {
    return (
        <div className="toast-area" role="status" aria-live="polite">
            {toast && (
                <div key={toast.id} className={`toast ${toast.type}`}>
                    {toast.type === 'success' ? '✔' : '✖'} {toast.text}
                </div>
            )}
        </div>
    );
}
