import type { PlannedOperation, Solution, SourceComponent, SubCategory, SubcomponentRef, TargetState } from '../types';
import {
    COMPONENT_TYPE_ATTRIBUTE,
    COMPONENT_TYPE_DISPLAY_STRING,
    COMPONENT_TYPE_ENTITY,
    COMPONENT_TYPE_ENTITY_KEY,
    COMPONENT_TYPE_ENTITY_RELATIONSHIP,
    COMPONENT_TYPE_SAVED_QUERY,
    COMPONENT_TYPE_SAVED_QUERY_VISUALIZATION,
    COMPONENT_TYPE_SYSTEM_FORM,
    COMPONENT_TYPE_WORKFLOW,
    componentKey,
    componentTypeLabel,
    subCategoryForType,
    workflowCategoryLabel,
} from './componentTypes';

type Row = Record<string, unknown>;

const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PAGES = 500;

function guid(value: string): string {
    if (!GUID_PATTERN.test(value)) {
        throw new Error(`Invalid identifier: ${value}`);
    }
    return value.toLowerCase();
}

function odataString(value: string): string {
    return `'${value.replace(/'/g, "''")}'`;
}

function str(value: unknown): string {
    return typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value);
}

function num(value: unknown): number | null {
    return typeof value === 'number' ? value : null;
}

function bool(value: unknown): boolean | null {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
        const v = value.toLowerCase();
        if (v === 'true' || v === '1' || v === 'yes') return true;
        if (v === 'false' || v === '0' || v === 'no') return false;
    }
    return null;
}

function label(value: unknown): string {
    const l = value as { UserLocalizedLabel?: { Label?: string } | null; LocalizedLabels?: Array<{ Label?: string }> } | undefined;
    return l?.UserLocalizedLabel?.Label ?? l?.LocalizedLabels?.[0]?.Label ?? '';
}

/** Runs an OData query through PPTB and follows @odata.nextLink paging. */
async function queryAll(query: string): Promise<Row[]> {
    const rows: Row[] = [];
    let next: string | undefined = query;
    for (let page = 0; next && page < MAX_PAGES; page++) {
        const result = (await window.dataverseAPI.queryData(next, undefined, { Prefer: 'odata.maxpagesize=5000' })) as { value: Row[]; '@odata.nextLink'?: string };
        rows.push(...(result.value ?? []));
        const link = result['@odata.nextLink'];
        next = link ? link.match(/\/api\/data\/v[\d.]+\/(.+)$/)?.[1] : undefined;
    }
    return rows;
}

/** Visible solutions except the Default Solution (unique name "Default" in every environment). */
export async function loadSolutions(): Promise<Solution[]> {
    const rows = await queryAll(
        "solutions?$select=solutionid,uniquename,friendlyname,version,ismanaged&$filter=isvisible eq true and uniquename ne 'Default'&$orderby=friendlyname asc",
    );
    return rows.map((r) => ({
        id: str(r.solutionid).toLowerCase(),
        uniqueName: str(r.uniquename),
        friendlyName: str(r.friendlyname) || str(r.uniquename),
        version: str(r.version),
        isManaged: r.ismanaged === true,
    }));
}

interface ComponentRow {
    solutionComponentId: string;
    componentType: number;
    objectId: string;
    rootBehavior: number | null;
    rootSolutionComponentId: string | null;
}

async function loadComponentRows(solutionId: string): Promise<ComponentRow[]> {
    const rows = await queryAll(
        `solutioncomponents?$select=solutioncomponentid,componenttype,objectid,rootcomponentbehavior,rootsolutioncomponentid&$filter=_solutionid_value eq ${guid(solutionId)}`,
    );
    return rows.map((r) => ({
        solutionComponentId: str(r.solutioncomponentid).toLowerCase(),
        componentType: num(r.componenttype) ?? 0,
        objectId: str(r.objectid).toLowerCase(),
        rootBehavior: num(r.rootcomponentbehavior),
        rootSolutionComponentId: r.rootsolutioncomponentid ? str(r.rootsolutioncomponentid).toLowerCase() : null,
    }));
}

interface SummaryInfo {
    displayName: string;
    schemaName: string;
    typeName: string;
    isManaged: boolean | null;
}

/** Display names from the documented msdyn_solutioncomponentsummary virtual table (best effort). */
async function loadSummaries(solutionId: string): Promise<Map<string, SummaryInfo>> {
    const select =
        'msdyn_solutioncomponentsummaries?$select=msdyn_objectid,msdyn_componenttype,msdyn_componenttypename,msdyn_displayname,msdyn_name,msdyn_schemaname,msdyn_uniquename,msdyn_ismanaged';
    const map = new Map<string, SummaryInfo>();
    const id = guid(solutionId);
    let rows: Row[] = [];
    try {
        rows = await queryAll(`${select}&$filter=msdyn_solutionid eq ${odataString(id)}`);
    } catch (quotedError) {
        try {
            rows = await queryAll(`${select}&$filter=msdyn_solutionid eq ${id}`);
        } catch (error) {
            console.warn('Component summary query failed, falling back to IDs and table metadata.', quotedError, error);
            return map;
        }
    }
    for (const r of rows) {
        const objectId = str(r.msdyn_objectid).toLowerCase();
        const type = typeof r.msdyn_componenttype === 'number' ? r.msdyn_componenttype : Number(r.msdyn_componenttype);
        if (!objectId || Number.isNaN(type)) continue;
        map.set(componentKey(type, objectId), {
            displayName: str(r.msdyn_displayname) || str(r.msdyn_name) || str(r.msdyn_uniquename),
            schemaName: str(r.msdyn_schemaname) || str(r.msdyn_uniquename) || str(r.msdyn_name),
            typeName: str(r.msdyn_componenttypename),
            isManaged: bool(r.msdyn_ismanaged),
        });
    }
    return map;
}

let tableMetadataCache: Promise<Map<string, { displayName: string; logicalName: string; isManaged: boolean | null }>> | null = null;

function loadTableMetadata() {
    if (!tableMetadataCache) {
        tableMetadataCache = window.dataverseAPI.getAllEntitiesMetadata(['MetadataId', 'LogicalName', 'DisplayName', 'IsManaged']).then((result) => {
            const map = new Map<string, { displayName: string; logicalName: string; isManaged: boolean | null }>();
            for (const e of result.value) {
                map.set(String(e.MetadataId).toLowerCase(), {
                    displayName: label(e.DisplayName) || e.LogicalName,
                    logicalName: e.LogicalName,
                    isManaged: bool(e.IsManaged),
                });
            }
            return map;
        });
        tableMetadataCache.catch(() => {
            tableMetadataCache = null;
        });
    }
    return tableMetadataCache;
}

async function loadWorkflowCategories(objectIds: string[]): Promise<Map<string, { name: string; category: number | undefined }>> {
    const map = new Map<string, { name: string; category: number | undefined }>();
    for (let i = 0; i < objectIds.length; i += 50) {
        const chunk = objectIds.slice(i, i + 50);
        const filter = chunk.map((id) => `workflowid eq ${guid(id)}`).join(' or ');
        const rows = await queryAll(`workflows?$select=workflowid,name,category&$filter=${filter}`);
        for (const r of rows) {
            map.set(str(r.workflowid).toLowerCase(), { name: str(r.name), category: num(r.category) ?? undefined });
        }
    }
    return map;
}

export function clearMetadataCache(): void {
    tableMetadataCache = null;
}

/** Root components of a solution with the subcomponents explicitly listed under each root. */
export async function loadSolutionComponents(solutionId: string): Promise<SourceComponent[]> {
    const [rows, summaries] = await Promise.all([loadComponentRows(solutionId), loadSummaries(solutionId)]);
    const hasTables = rows.some((r) => r.componentType === COMPONENT_TYPE_ENTITY);
    const tables = hasTables ? await loadTableMetadata().catch(() => new Map()) : new Map();
    const workflowIds = rows.filter((r) => r.componentType === COMPONENT_TYPE_WORKFLOW).map((r) => r.objectId);
    const workflows = workflowIds.length > 0 ? await loadWorkflowCategories(workflowIds).catch(() => new Map()) : new Map();

    const byId = new Map(rows.map((r) => [r.solutionComponentId, r]));
    const roots = rows.filter((r) => !r.rootSolutionComponentId || !byId.has(r.rootSolutionComponentId));
    const components = new Map<string, SourceComponent>();

    const describe = (r: ComponentRow) => {
        const key = componentKey(r.componentType, r.objectId);
        const summary = summaries.get(key);
        const table = r.componentType === COMPONENT_TYPE_ENTITY ? tables.get(r.objectId) : undefined;
        const workflow = r.componentType === COMPONENT_TYPE_WORKFLOW ? workflows.get(r.objectId) : undefined;
        const displayName = summary?.displayName || table?.displayName || workflow?.name || r.objectId;
        const schemaName = summary?.schemaName || table?.logicalName || '';
        const typeName = workflowCategoryLabel(workflow?.category) ?? componentTypeLabel(r.componentType, summary?.typeName);
        const isManaged = summary?.isManaged ?? table?.isManaged ?? null;
        return { key, displayName, schemaName, typeName, isManaged };
    };

    for (const r of roots) {
        const d = describe(r);
        components.set(r.solutionComponentId, {
            key: d.key,
            solutionId,
            componentType: r.componentType,
            objectId: r.objectId,
            displayName: d.displayName,
            schemaName: d.schemaName,
            typeName: d.typeName,
            isManaged: d.isManaged,
            rootBehavior: r.rootBehavior,
            subcomponents: [],
        });
    }

    for (const r of rows) {
        if (!r.rootSolutionComponentId) continue;
        const parent = components.get(r.rootSolutionComponentId);
        if (!parent) continue;
        const d = describe(r);
        parent.subcomponents.push({
            key: d.key,
            componentType: r.componentType,
            objectId: r.objectId,
            name: d.schemaName || d.displayName,
            category: subCategoryForType(r.componentType),
            typeName: d.typeName,
        });
    }

    await resolveSubcomponentNames([...components.values()]);
    return [...components.values()];
}

/** The component summary has no names for table subcomponents, so they are resolved from table metadata. */
async function resolveSubcomponentNames(components: SourceComponent[]): Promise<void> {
    const unnamed = (s: SubcomponentRef) => s.name === s.objectId;
    const tables = components.filter((c) => c.componentType === COMPONENT_TYPE_ENTITY && c.subcomponents.some(unnamed));
    const names = new Map<string, string>();

    for (let i = 0; i < tables.length; i += 4) {
        await Promise.all(
            tables.slice(i, i + 4).map(async (t) => {
                try {
                    const result = await loadTableSubcomponents(t.objectId);
                    Object.values(result.groups)
                        .flat()
                        .forEach((s) => names.set(s.key, s.name));
                } catch (error) {
                    console.warn(`Could not resolve subcomponent names for table ${t.objectId}`, error);
                }
            }),
        );
    }

    const displayStringIds = components.flatMap((c) => c.subcomponents.filter((s) => unnamed(s) && s.componentType === COMPONENT_TYPE_DISPLAY_STRING && !names.has(s.key)));
    for (let i = 0; i < displayStringIds.length; i += 50) {
        const chunk = displayStringIds.slice(i, i + 50);
        try {
            const rows = await queryAll(`displaystrings?$select=displaystringid,displaystringkey&$filter=${chunk.map((s) => `displaystringid eq ${guid(s.objectId)}`).join(' or ')}`);
            rows.forEach((r) => names.set(componentKey(COMPONENT_TYPE_DISPLAY_STRING, str(r.displaystringid)), str(r.displaystringkey)));
        } catch (error) {
            console.warn('Could not resolve display string names', error);
        }
    }

    for (const c of components) {
        for (const s of c.subcomponents) {
            const name = names.get(s.key);
            if (name && unnamed(s)) s.name = name;
        }
    }
}

export async function loadTargetState(solutionId: string): Promise<TargetState> {
    const rows = await loadComponentRows(solutionId);
    const state: TargetState = new Map();
    for (const r of rows) {
        state.set(componentKey(r.componentType, r.objectId), { rootBehavior: r.rootBehavior });
    }
    return state;
}

export interface TableSubcomponents {
    logicalName: string;
    groups: Record<SubCategory, SubcomponentRef[]>;
    errors: string[];
}

/** All subcomponents of a table that can be added individually (from table metadata and related tables). */
export async function loadTableSubcomponents(tableMetadataId: string): Promise<TableSubcomponents> {
    const entity = await window.dataverseAPI.getEntityMetadata(guid(tableMetadataId), false, ['LogicalName']);
    const logical = entity.LogicalName;
    const errors: string[] = [];
    const groups: Record<SubCategory, SubcomponentRef[]> = {
        columns: [],
        relationships: [],
        keys: [],
        forms: [],
        views: [],
        charts: [],
        businessRules: [],
        other: [],
    };

    const add = (category: SubCategory, componentType: number, id: unknown, name: unknown) => {
        const objectId = str(id).toLowerCase();
        if (!objectId) return;
        const key = componentKey(componentType, objectId);
        if (groups[category].some((s) => s.key === key)) return;
        groups[category].push({ key, componentType, objectId, name: str(name) || objectId, category, typeName: componentTypeLabel(componentType) });
    };

    const safe = async (what: string, run: () => Promise<void>) => {
        try {
            await run();
        } catch (error) {
            console.error(`Failed to load ${what}`, error);
            errors.push(what);
        }
    };

    const entityFilter = odataString(logical);
    await Promise.all([
        safe('columns', async () => {
            const r = await window.dataverseAPI.getEntityRelatedMetadata(logical, 'Attributes', ['MetadataId', 'LogicalName', 'AttributeOf']);
            r.value.filter((a) => !a.AttributeOf).forEach((a) => add('columns', COMPONENT_TYPE_ATTRIBUTE, a.MetadataId, a.LogicalName));
        }),
        safe('relationships', async () => {
            for (const path of ['OneToManyRelationships', 'ManyToOneRelationships', 'ManyToManyRelationships'] as const) {
                const r = await window.dataverseAPI.getEntityRelatedMetadata(logical, path, ['MetadataId', 'SchemaName']);
                r.value.forEach((rel) => add('relationships', COMPONENT_TYPE_ENTITY_RELATIONSHIP, rel.MetadataId, rel.SchemaName));
            }
        }),
        safe('keys', async () => {
            const r = await window.dataverseAPI.getEntityRelatedMetadata(logical, 'Keys', ['MetadataId', 'LogicalName']);
            r.value.forEach((k) => add('keys', COMPONENT_TYPE_ENTITY_KEY, k.MetadataId, k.LogicalName));
        }),
        safe('forms', async () => {
            const rows = await queryAll(`systemforms?$select=formid,name&$filter=objecttypecode eq ${entityFilter}&$orderby=name asc`);
            rows.forEach((f) => add('forms', COMPONENT_TYPE_SYSTEM_FORM, f.formid, f.name));
        }),
        safe('views', async () => {
            const rows = await queryAll(`savedqueries?$select=savedqueryid,name&$filter=returnedtypecode eq ${entityFilter}&$orderby=name asc`);
            rows.forEach((v) => add('views', COMPONENT_TYPE_SAVED_QUERY, v.savedqueryid, v.name));
        }),
        safe('charts', async () => {
            const rows = await queryAll(
                `savedqueryvisualizations?$select=savedqueryvisualizationid,name&$filter=primaryentitytypecode eq ${entityFilter}&$orderby=name asc`,
            );
            rows.forEach((c) => add('charts', COMPONENT_TYPE_SAVED_QUERY_VISUALIZATION, c.savedqueryvisualizationid, c.name));
        }),
        safe('business rules', async () => {
            const rows = await queryAll(`workflows?$select=workflowid,name&$filter=category eq 2 and type eq 1 and primaryentity eq ${entityFilter}&$orderby=name asc`);
            rows.forEach((w) => add('businessRules', COMPONENT_TYPE_WORKFLOW, w.workflowid, w.name));
        }),
    ]);

    groups.businessRules.forEach((s) => (s.typeName = 'Business Rule'));
    groups.columns.sort((a, b) => a.name.localeCompare(b.name));
    groups.relationships.sort((a, b) => a.name.localeCompare(b.name));
    groups.keys.sort((a, b) => a.name.localeCompare(b.name));
    return { logicalName: logical, groups, errors };
}

export async function addSolutionComponent(operation: PlannedOperation, targetUniqueName: string): Promise<void> {
    const parameters: Record<string, unknown> = {
        ComponentId: guid(operation.objectId),
        ComponentType: operation.componentType,
        SolutionUniqueName: targetUniqueName,
        AddRequiredComponents: false,
    };
    if (operation.componentType === COMPONENT_TYPE_ENTITY) {
        parameters.DoNotIncludeSubcomponents = operation.doNotIncludeSubcomponents ?? false;
    }
    await window.dataverseAPI.execute({ operationName: 'AddSolutionComponent', operationType: 'action', parameters });
}

export async function getEnvironmentId(): Promise<string | null> {
    try {
        const result = await window.dataverseAPI.execute({
            operationName: 'RetrieveCurrentOrganization',
            operationType: 'function',
            parameters: { AccessType: "Microsoft.Dynamics.CRM.EndpointAccessType'Default'" },
        });
        const detail = result.Detail as { EnvironmentId?: string } | undefined;
        return detail?.EnvironmentId || null;
    } catch (error) {
        console.warn('RetrieveCurrentOrganization failed; solution links will use the environment URL.', error);
        return null;
    }
}

export function solutionUrl(environmentId: string | null, connectionUrl: string, solutionId: string): string {
    if (environmentId) {
        return `https://make.powerapps.com/environments/${encodeURIComponent(environmentId)}/solutions/${solutionId}`;
    }
    return `${connectionUrl.replace(/\/+$/, '')}/tools/solution/edit.aspx?id=${solutionId}`;
}

export const SYSTEM_SOLUTIONS_NOT_ALLOWED_AS_TARGET = ['Default', 'Active', 'Basic'];
