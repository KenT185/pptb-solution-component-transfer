import type { SubCategory, SubcomponentRef, TableScope } from '../types';

const CATEGORY_LABELS: Record<SubCategory, { singular: string; plural: string; short?: string }> = {
    columns: { singular: 'column', plural: 'columns' },
    relationships: { singular: 'relationship', plural: 'relationships', short: 'rel.' },
    keys: { singular: 'key', plural: 'keys' },
    forms: { singular: 'form', plural: 'forms' },
    views: { singular: 'view', plural: 'views' },
    charts: { singular: 'chart', plural: 'charts' },
    businessRules: { singular: 'business rule', plural: 'business rules' },
    other: { singular: 'subcomponent', plural: 'subcomponents' },
};

export const CATEGORY_ORDER: SubCategory[] = ['columns', 'relationships', 'keys', 'forms', 'views', 'charts', 'businessRules', 'other'];

export const CATEGORY_TITLES: Record<SubCategory, string> = {
    columns: 'Columns',
    relationships: 'Relationships',
    keys: 'Keys',
    forms: 'Forms',
    views: 'Views',
    charts: 'Charts',
    businessRules: 'Business rules',
    other: 'Other subcomponents',
};

export function categorySingular(category: SubCategory): string {
    return CATEGORY_LABELS[category].singular;
}

function countParts(subcomponents: SubcomponentRef[]): string[] {
    const counts = new Map<SubCategory, number>();
    for (const s of subcomponents) {
        counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    }
    return CATEGORY_ORDER.filter((c) => counts.has(c)).map((c) => {
        const n = counts.get(c)!;
        const label = CATEGORY_LABELS[c];
        return `${n} ${label.short ?? (n === 1 ? label.singular : label.plural)}`;
    });
}

/** Text used on the scope button in the main view, e.g. "3 columns, 1 rel., metadata ✓". */
export function describeScopeShort(scope: TableScope): string {
    if (scope.mode === 'all') {
        return 'All subcomponents';
    }
    return [...countParts(scope.subcomponents), `metadata ${scope.includeMetadata ? '✓' : '✗'}`].join(', ');
}

/** Text used in the preview, e.g. "metadata + 3 columns + 1 rel.". */
export function describeScopeLong(scope: TableScope): string {
    if (scope.mode === 'all') {
        return 'All subcomponents';
    }
    const parts = countParts(scope.subcomponents);
    if (scope.includeMetadata) {
        parts.unshift('metadata');
    }
    return parts.length > 0 ? parts.join(' + ') : 'Nothing selected';
}
