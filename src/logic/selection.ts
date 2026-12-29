import { COMPONENT_TYPE_ENTITY } from '../dataverse/componentTypes';
import { RootBehavior, type ComponentSelection, type SourceComponent, type TableScope } from '../types';

export function rowKey(component: SourceComponent): string {
    return `${component.solutionId}|${component.key}`;
}

export function isTable(component: SourceComponent): boolean {
    return component.componentType === COMPONENT_TYPE_ENTITY;
}

/** Mirrors the source solution: "Include all objects" stays all, otherwise its explicit subcomponents; metadata on by default. */
export function defaultTableScope(component: SourceComponent): TableScope {
    if (component.rootBehavior === RootBehavior.IncludeSubcomponents) {
        return { mode: 'all', includeMetadata: true, subcomponents: [] };
    }
    return { mode: 'selected', includeMetadata: true, subcomponents: [...component.subcomponents] };
}

export function makeSelection(component: SourceComponent, tableScope?: TableScope): ComponentSelection {
    return isTable(component) ? { component, tableScope: tableScope ?? defaultTableScope(component) } : { component };
}
