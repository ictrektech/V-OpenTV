import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Hono } from 'hono';
import type { TemplateStore } from '../server/projects/templates.ts';
import { exportTemplateDocument, MAX_TEMPLATE_TRANSFER_BYTES, parseTemplateTransfer, TEMPLATE_TRANSFER_FORMAT } from '../server/projects/template-transfer.ts';
import { registerTemplateTransferRoutes } from '../server/template-transfer-routes.ts';
import type { WorkflowTemplate } from '../shared/types.ts';

const sampleTemplate: WorkflowTemplate = {
  id: 'tpl-sample',
  name: 'My Flow',
  description: 'Two nodes',
  category: 'custom',
  aspectRatio: '9:16',
  tags: ['custom'],
  builtin: false,
  source: 'custom',
  createdAt: '2026-01-01T00:00:00.000Z',
  nodes: [
    { id: 'n1', type: 'text', position: { x: 0, y: 0 }, data: { label: 'Prompt', nodeType: 'text', status: 'idle' } },
    { id: 'n2', type: 'video', position: { x: 200, y: 0 }, data: { label: 'Video', nodeType: 'video', status: 'idle' } },
  ],
  edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
};

test('template transfer documents round-trip and validate bounded input', () => {
  const document = exportTemplateDocument(sampleTemplate);
  assert.equal(document.format, TEMPLATE_TRANSFER_FORMAT);
  assert.equal(document.version, 1);
  const parsed = parseTemplateTransfer(JSON.stringify(document));
  assert.equal(parsed.name, 'My Flow');
  assert.equal(parsed.nodes?.length, 2);
  assert.equal(parsed.edges?.length, 1);
  assert.equal(parsed.aspectRatio, '9:16');

  const raw = parseTemplateTransfer(JSON.stringify({ name: 'Raw', nodes: sampleTemplate.nodes, edges: [] }));
  assert.equal(raw.name, 'Raw');
  assert.equal(raw.category, 'custom');

  const withBom = parseTemplateTransfer(`\uFEFF${JSON.stringify({ name: 'BOM', nodes: [] })}`);
  assert.equal(withBom.name, 'BOM');

  assert.throws(() => parseTemplateTransfer('not json'), /JSON/);
  assert.throws(() => parseTemplateTransfer('[]'), /Invalid template/);
  assert.throws(() => parseTemplateTransfer(JSON.stringify({ format: 'other', template: {} })), /OpenTV/);
  assert.throws(() => parseTemplateTransfer(JSON.stringify({ format: TEMPLATE_TRANSFER_FORMAT, version: 2, template: { name: 'x', nodes: [] } })), /version/);
  assert.throws(() => parseTemplateTransfer(JSON.stringify({ name: '', nodes: [] })), /name/);
  assert.throws(() => parseTemplateTransfer(JSON.stringify({ name: 'Bad', nodes: [{ id: 'n1' }] })), /required fields/);
  assert.throws(() => parseTemplateTransfer(JSON.stringify({ name: 'Bad', nodes: [{ id: 'n', type: 'text', position: { x: 0, y: 'a' }, data: {} }] })), /position/);
});

test('template import and export routes save sanitized custom templates', async () => {
  const saved: unknown[] = [];
  const store = {
    saveTemplate: async (input: unknown) => {
      saved.push(input);
      return { ...(input as object), id: 'tpl-new', source: 'custom', builtin: false, createdAt: '' };
    },
    listTemplates: async () => [sampleTemplate],
  } as unknown as TemplateStore;
  const app = new Hono();
  registerTemplateTransferRoutes(app, { templateStore: store });

  const form = new FormData();
  form.append('file', new File([JSON.stringify(exportTemplateDocument(sampleTemplate))], 'flow.opentv-template.json', { type: 'application/json' }));
  const upload = await app.request('/templates/import', { method: 'POST', body: form });
  assert.equal(upload.status, 201);
  const uploaded = await upload.json() as { template?: { id?: string; source?: string; name?: string } };
  assert.equal(uploaded.template?.id, 'tpl-new');
  assert.equal(uploaded.template?.source, 'custom');
  assert.equal((saved[0] as { name?: string }).name, 'My Flow');

  const bad = await app.request('/templates/import', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: '', nodes: [] }),
  });
  assert.equal(bad.status, 400);

  const tooBig = await app.request('/templates/import', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: 'x'.repeat(MAX_TEMPLATE_TRANSFER_BYTES + 1),
  });
  assert.equal(tooBig.status, 413);

  const exported = await app.request('/templates/tpl-sample/export');
  assert.equal(exported.status, 200);
  const document = await exported.json() as { format?: string; template?: { name?: string } };
  assert.equal(document.format, TEMPLATE_TRANSFER_FORMAT);
  assert.equal(document.template?.name, 'My Flow');

  const missing = await app.request('/templates/tpl-other/export');
  assert.equal(missing.status, 404);
});
