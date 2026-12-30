export interface Solution {
    id: string;
    uniqueName: string;
    friendlyName: string;
    version: string;
    isManaged: boolean;
}

/** Values of solutioncomponent.rootcomponentbehavior (Microsoft Learn). */
export const RootBehavior = {
    IncludeSubcomponents: 0,
    DoNotIncludeSubcomponents: 1,
    IncludeAsShellOnly: 2,
} as const;

export type SubCategory = 'columns' | 'relationships' | 'keys' | 'forms' | 'views' | 'charts' | 'businessRules' | 'other';

export interface SubcomponentRef {
    /** `${componentType}:${objectId}` */
    key: string;
    componentType: number;
    objectId: string;
    name: string;
    category: SubCategory;
    typeName: string;
}

export interface SourceComponent {
    /** `${componentType}:${objectId}` - identical for the same component in different solutions. */
    key: string;
    solutionId: string;
    componentType: number;
    objectId: string;
    displayName: string;
    schemaName: string;
    typeName: string;
    isManaged: boolean | null;
    rootBehavior: number | null;
    /** Subcomponents explicitly listed in the source solution (rows pointing to this root). */
    subcomponents: SubcomponentRef[];
}

export interface TableScope {
    mode: 'all' | 'selected';
    includeMetadata: boolean;
    subcomponents: SubcomponentRef[];
}

export interface ComponentSelection {
    component: SourceComponent;
    /** Only for tables (componenttype 1). */
    tableScope?: TableScope;
}

export interface TargetComponentState {
    rootBehavior: number | null;
}

/** Components currently in the target solution keyed by `${componentType}:${objectId}`. */
export type TargetState = Map<string, TargetComponentState>;

export type OperationKind = 'component' | 'tableAll' | 'tableMetadata' | 'subcomponent';

export interface PlannedOperation {
    id: string;
    kind: OperationKind;
    componentType: number;
    objectId: string;
    /** Sent to AddSolutionComponent only for tables. */
    doNotIncludeSubcomponents?: boolean;
    componentName: string;
    typeName: string;
    /** Table scope part or subcomponent; empty for non-table components. */
    subcomponentType: string;
    subcomponentName: string;
    subcomponentId: string;
    sourceSolutionId: string;
    skipReason?: string;
}

export interface PlanItem {
    key: string;
    componentName: string;
    typeName: string;
    alsoInSolutionIds: string[];
    operations: PlannedOperation[];
}

export interface PlanGroup {
    solutionId: string;
    items: PlanItem[];
}

export interface TransferPlan {
    groups: PlanGroup[];
    operations: PlannedOperation[];
}

export type OperationStatus = 'added' | 'skipped' | 'failed' | 'notProcessed';

export interface OperationResult {
    operation: PlannedOperation;
    status: OperationStatus;
    message?: string;
}

export interface ProgressState {
    total: number;
    processed: number;
    added: number;
    skipped: number;
    failed: number;
    current?: PlannedOperation;
}
