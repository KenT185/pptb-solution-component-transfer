import { useEffect, useMemo, useRef, useState } from 'react';

interface Option {
    value: string;
    label: string;
}

interface Props {
    value: string;
    options: Option[];
    placeholder: string;
    onChange: (value: string) => void;
}

/** Text input that filters a dropdown list by any part of the option label. */
export function SearchableSelect({ value, options, placeholder, onChange }: Props) {
    const selected = options.find((o) => o.value === value);
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');
    const [active, setActive] = useState(0);
    const root = useRef<HTMLDivElement>(null);

    const filtered = useMemo(() => {
        const q = text.trim().toLowerCase();
        return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
    }, [options, text]);

    useEffect(() => {
        if (!open) return;
        const onPointer = (e: MouseEvent) => {
            if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', onPointer);
        return () => document.removeEventListener('mousedown', onPointer);
    }, [open]);

    const choose = (option: Option) => {
        onChange(option.value);
        setOpen(false);
        setText('');
    };

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(i + 1, filtered.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter' && open && filtered[active]) {
            e.preventDefault();
            choose(filtered[active]);
        } else if (e.key === 'Escape') {
            setOpen(false);
            setText('');
        }
    };

    return (
        <div className="dd searchable" ref={root}>
            <input
                className="in"
                role="combobox"
                aria-expanded={open}
                placeholder={selected ? selected.label : placeholder}
                value={open ? text : selected?.label ?? ''}
                onClick={() => setOpen(true)}
                onFocus={() => {
                    setOpen(true);
                    setText('');
                    setActive(0);
                }}
                onChange={(e) => {
                    setText(e.target.value);
                    setActive(0);
                    setOpen(true);
                }}
                onKeyDown={onKeyDown}
            />
            {value && (
                <button type="button" className="clear-x" aria-label="Clear target solution" title="Clear" onClick={() => onChange('')}>
                    ✕
                </button>
            )}
            {open && (
                <div className="dd-menu" role="listbox">
                    {filtered.length === 0 && <div className="dd-option mut">No solutions match.</div>}
                    {filtered.map((o, i) => (
                        <div
                            key={o.value}
                            role="option"
                            aria-selected={o.value === value}
                            className={`dd-option${o.value === value ? ' selected' : ''}${i === active ? ' active' : ''}`}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => choose(o)}
                        >
                            {o.label}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
