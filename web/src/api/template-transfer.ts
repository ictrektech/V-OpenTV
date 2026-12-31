import type { WorkflowTemplate } from '@shared/types';
import { request } from './client';

export async function importTemplateFile(file: File): Promise<WorkflowTemplate> {
  const form = new FormData();
  form.append('file', file, file.name);
  const result = await request<{ template: WorkflowTemplate }>('/templates/import', { method: 'POST', body: form });
  return result.template;
}

export async function importTemplateFromNas(path: string): Promise<WorkflowTemplate> {
  const result = await request<{ template: WorkflowTemplate }>('/templates/import-nas', {
    method: 'POST',
    body: JSON.stringify({ path }),
  });
  return result.template;
}

export async function fetchTemplateExport(templateId: string): Promise<unknown> {
  return request<unknown>(`/templates/${encodeURIComponent(templateId)}/export`);
}
