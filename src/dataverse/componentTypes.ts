import type { SubCategory } from '../types';

export const COMPONENT_TYPE_ENTITY = 1;
export const COMPONENT_TYPE_ATTRIBUTE = 2;
export const COMPONENT_TYPE_ENTITY_RELATIONSHIP = 10;
export const COMPONENT_TYPE_ENTITY_KEY = 14;
export const COMPONENT_TYPE_DISPLAY_STRING = 22;
export const COMPONENT_TYPE_SAVED_QUERY = 26;
export const COMPONENT_TYPE_WORKFLOW = 29;
export const COMPONENT_TYPE_SAVED_QUERY_VISUALIZATION = 59;
export const COMPONENT_TYPE_SYSTEM_FORM = 60;

/**
 * Labels of the solutioncomponent.componenttype choice as documented on Microsoft Learn,
 * with current maker terminology for the most common metadata types.
 * Types not listed here (e.g. solution-aware tables) use the type name returned by the component summary.
 */
const COMPONENT_TYPE_LABELS: Record<number, string> = {
    1: 'Table',
    2: 'Column',
    3: 'Relationship',
    4: 'Attribute Picklist Value',
    5: 'Attribute Lookup Value',
    6: 'View Attribute',
    7: 'Localized Label',
    8: 'Relationship Extra Condition',
    9: 'Choice',
    10: 'Relationship',
    11: 'Entity Relationship Role',
    12: 'Entity Relationship Relationships',
    13: 'Managed Property',
    14: 'Key',
    16: 'Privilege',
    17: 'PrivilegeObjectTypeCode',
    18: 'Index',
    20: 'Security Role',
    21: 'Role Privilege',
    22: 'Display String',
    23: 'Display String Map',
    24: 'Form',
    25: 'Organization',
    26: 'View',
    29: 'Process',
    31: 'Report',
    32: 'Report Entity',
    33: 'Report Category',
    34: 'Report Visibility',
    35: 'Attachment',
    36: 'Email Template',
    37: 'Contract Template',
    38: 'KB Article Template',
    39: 'Mail Merge Template',
    44: 'Duplicate Rule',
    45: 'Duplicate Rule Condition',
    46: 'Entity Map',
    47: 'Attribute Map',
    48: 'Ribbon Command',
    49: 'Ribbon Context Group',
    50: 'Ribbon Customization',
    52: 'Ribbon Rule',
    53: 'Ribbon Tab To Command Map',
    55: 'Ribbon Diff',
    59: 'Chart',
    60: 'System Form',
    61: 'Web Resource',
    62: 'Site Map',
    63: 'Connection Role',
    64: 'Complex Control',
    65: 'Hierarchy Rule',
    66: 'Custom Control',
    68: 'Custom Control Default Config',
    70: 'Field Security Profile',
    71: 'Field Permission',
    90: 'Plugin Type',
    91: 'Plugin Assembly',
    92: 'SDK Message Processing Step',
    93: 'SDK Message Processing Step Image',
    95: 'Service Endpoint',
    150: 'Routing Rule',
    151: 'Routing Rule Item',
    152: 'SLA',
    153: 'SLA Item',
    154: 'Convert Rule',
    155: 'Convert Rule Item',
    161: 'Mobile Offline Profile',
    162: 'Mobile Offline Profile Item',
    165: 'Similarity Rule',
    166: 'Data Source Mapping',
    201: 'SDKMessage',
    202: 'SDKMessageFilter',
    203: 'SdkMessagePair',
    204: 'SdkMessageRequest',
    205: 'SdkMessageRequestField',
    206: 'SdkMessageResponse',
    207: 'SdkMessageResponseField',
    208: 'Import Map',
    210: 'WebWizard',
    300: 'Canvas App',
    371: 'Connector',
    372: 'Connector',
    380: 'Environment Variable Definition',
    381: 'Environment Variable Value',
    400: 'AI Project Type',
    401: 'AI Project',
    402: 'AI Configuration',
    430: 'Entity Analytics Configuration',
    431: 'Attribute Image Configuration',
    432: 'Entity Image Configuration',
};

export function componentTypeLabel(componentType: number, summaryTypeName?: string): string {
    return COMPONENT_TYPE_LABELS[componentType] ?? (summaryTypeName || `Component type ${componentType}`);
}

/** Labels of workflow.category (Microsoft Learn, workflow table). */
const WORKFLOW_CATEGORY_LABELS: Record<number, string> = {
    0: 'Classic Workflow',
    1: 'Dialog',
    2: 'Business Rule',
    3: 'Action',
    4: 'Business Process Flow',
    5: 'Cloud Flow',
    6: 'Desktop Flow',
    7: 'AI Flow',
};

export function workflowCategoryLabel(category: number | undefined): string | undefined {
    return category === undefined ? undefined : WORKFLOW_CATEGORY_LABELS[category];
}

export function subCategoryForType(componentType: number): SubCategory {
    switch (componentType) {
        case COMPONENT_TYPE_ATTRIBUTE:
            return 'columns';
        case COMPONENT_TYPE_ENTITY_RELATIONSHIP:
            return 'relationships';
        case COMPONENT_TYPE_ENTITY_KEY:
            return 'keys';
        case COMPONENT_TYPE_SYSTEM_FORM:
            return 'forms';
        case COMPONENT_TYPE_SAVED_QUERY:
            return 'views';
        case COMPONENT_TYPE_SAVED_QUERY_VISUALIZATION:
            return 'charts';
        case COMPONENT_TYPE_WORKFLOW:
            return 'businessRules';
        default:
            return 'other';
    }
}

export function componentKey(componentType: number, objectId: string): string {
    return `${componentType}:${objectId.toLowerCase()}`;
}
