/** English plural for a lower-case component type label, e.g. "plugin assembly" -> "plugin assemblies". */
export function pluralize(label: string): string {
    if (/[^aeiou]y$/i.test(label)) return `${label.slice(0, -1)}ies`;
    if (/(s|x|z|ch|sh)$/i.test(label) && !/[^s]s$/i.test(label)) return `${label}es`;
    if (/[^s]s$/i.test(label)) return label;
    return `${label}s`;
}

export function countLabel(count: number, label: string): string {
    return `${count} ${count === 1 ? label : pluralize(label)}`;
}
