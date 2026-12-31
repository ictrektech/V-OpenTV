import { WORKFLOW_TEMPLATE_CATEGORIES, type AspectRatio, type CanvasEdge, type CanvasGroup, type CanvasNode, type WorkflowTemplate, type WorkflowTemplateCategory } from '../../shared/types.ts';
import type { TemplateInput } from '../../shared/canvas-groups.ts';

export const TEMPLATE_TRANSFER_FORMAT = 'opentv-template' as const;
export const TEMPLATE_TRANSFER_VERSION = 1 as const;
export const MAX_TEMPLATE_TRANSFER_BYTES = 2 * 1024 * 1024;
const MAX_TEMPLATE_NODES = 300;
const MAX_TEMPLATE_EDGES = 1000;
const MAX_TEMPLATE_GROUPS = 200;
const ASPECT_RATIOS = new Set<AspectRatio>(['auto', '9:16', '16:9', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9', '9:21', '5:4', '4:5', '2:1', '1:2', '2.39:1']);

export interface TemplateTransferDocument {
  format: typeof TEMPLATE_TRANSFER_FORMAT;
  version: typeof TEMPLATE_TRANSFER_VERSION;
  exportedAt: string;
  template: {
    name: string;
    description: string;
    category: WorkflowTemplateCategory;
    aspectRatio: AspectRatio;
    tags: string[];
    nodes: CanvasNode[];
    edges: CanvasEdge[];
    groups?: CanvasGroup[];
  };
}

export function exportTemplateDocument(template: WorkflowTemplate): TemplateTransferDocument {
  return {
    format: TEMPLATE_TRANSFER_FORMAT,
    version: TEMPLATE_TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    template: {
      name: template.name,
      description: template.description,
      category: template.category,
      aspectRatio: template.aspectRatio,
      tags: [...template.tags],
      nodes: structuredClone(template.nodes),
      edges: structuredClone(template.edges),
      ...(template.groups?.length ? { groups: structuredClone(template.groups) } : {}),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function boundedString(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function boundedId(value: unknown, max: number): string {
  return typeof value === 'string' && value.trim() ? value.slice(0, max) : '';
}

function validateNodes(value: unknown): CanvasNode[] {
  if (!Array.isArray(value)) throw new Error('Template nodes are missing');
  if (value.length > MAX_TEMPLATE_NODES) throw new Error(`Template cannot contain more than ${MAX_TEMPLATE_NODES} nodes`);
  return value.map((raw, index) => {
    if (!isRecord(raw)) throw new Error(`Node ${index + 1} is invalid`);
    const id = boundedId(raw.id, 120);
    const type = boundedId(raw.type, 80);
    if (!id || !type || !isRecord(raw.position) || !isRecord(raw.data)) {
      throw new Error(`Node ${index + 1} is missing required fields`);
    }
    const x = raw.position.x;
    const y = raw.position.y;
    if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) {
      throw new Error(`Node ${index + 1} has an invalid position`);
    }
    return { ...raw, id, type, position: { x, y }, data: raw.data } as unknown as CanvasNode;
  });
}

function validateEdges(value: unknown): CanvasEdge[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('Template edges are invalid');
  if (value.length > MAX_TEMPLATE_EDGES) throw new Error(`Template cannot contain more than ${MAX_TEMPLATE_EDGES} edges`);
  return value.map((raw, index) => {
    if (!isRecord(raw) || !boundedId(raw.id, 120) || !boundedId(raw.source, 120) || !boundedId(raw.target, 120)) {
      throw new Error(`Edge ${index + 1} is invalid`);
    }
    return raw as unknown as CanvasEdge;
  });
}

function validateGroups(value: unknown): CanvasGroup[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new Error('Template groups are invalid');
  if (value.length > MAX_TEMPLATE_GROUPS) throw new Error(`Template cannot contain more than ${MAX_TEMPLATE_GROUPS} groups`);
  return value.filter(isRecord) as unknown as CanvasGroup[];
}

export function parseTemplateTransfer(text: string): TemplateInput {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Template file is not valid JSON');
  }
  if (!isRecord(parsed)) throw new Error('Invalid template file format');
  let template: Record<string, unknown> = parsed;
  if ('format' in parsed || 'template' in parsed) {
    if (parsed.format !== undefined && parsed.format !== TEMPLATE_TRANSFER_FORMAT) throw new Error('Not an OpenTV template file');
    if (parsed.version !== undefined && parsed.version !== TEMPLATE_TRANSFER_VERSION) throw new Error('Unsupported template file version');
    if (!isRecord(parsed.template)) throw new Error('Template file is missing the template field');
    template = parsed.template;
  }
  const name = boundedString(template.name, 120);
  if (!name) throw new Error('Template name is required');
  const nodes = validateNodes(template.nodes);
  const edges = validateEdges(template.edges);
  const groups = validateGroups(template.groups);
  const description = boundedString(template.description, 500);
  const category = typeof template.category === 'string' &&
    (WORKFLOW_TEMPLATE_CATEGORIES as readonly string[]).includes(template.category)
    ? template.category as WorkflowTemplateCategory : 'custom';
  const aspectRatio = typeof template.aspectRatio === 'string' &&
    ASPECT_RATIOS.has(template.aspectRatio as AspectRatio)
    ? template.aspectRatio as AspectRatio : '9:16';
  const tags = Array.isArray(template.tags)
    ? template.tags.map(tag => boundedString(tag, 40)).filter(Boolean).slice(0, 10)
    : [];
  return {
    name,
    description,
    category,
    aspectRatio,
    tags,
    nodes,
    edges,
    ...(groups?.length ? { groups } : {}),
  };
}
