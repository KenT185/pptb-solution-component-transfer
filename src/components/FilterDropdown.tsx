import { useEffect, useRef, useState } from 'react';

interface Option {
    value: string;
    label: string;
}

interface Props {
    label: string;
    value: string;
    options: Option[];
    onChange: (value: string) => void;
}

/** Dropdown whose list shows the filter name once as a header, separated from the options by a thin line. */
export function FilterDropdown({ label, value, options, onChange }: Props) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const selected = options.find((o) => o.value === value) ?? options[0];

    useEffect(() => {
        if (!open) return;
        const onPointer = (e: MouseEvent) => {
            if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onPointer);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    return (
        <div className="dd" ref={root}>
            <button type="button" className="in dd-button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
                <span>
                    {label}: {selected?.label}
                </span>
                <span className="mut">▾</span>
            </button>
            {open && (
                <div className="dd-menu" role="listbox" aria-label={label}>
                    <div className="dd-header">{label}</div>
                    {options.map((o) => (
                        <div
                            key={o.value}
                            role="option"
                            aria-selected={o.value === value}
                            className={`dd-option${o.value === value ? ' selected' : ''}`}
                            onClick={() => {
                                onChange(o.value);
                                setOpen(false);
                            }}
                        >
                            {o.label}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
