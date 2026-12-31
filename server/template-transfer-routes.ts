import type { Hono } from 'hono';
import type { TemplateStore } from './projects/templates.ts';
import { exportTemplateDocument, MAX_TEMPLATE_TRANSFER_BYTES, parseTemplateTransfer } from './projects/template-transfer.ts';
import { readNasFile } from './nas-output.ts';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function exportFileName(name: string): string {
  const safe = name.replace(/[\\/:*?"<>|\x00-\x1f]+/g, '-').trim().slice(0, 60) || 'template';
  return `${safe}.opentv-template.json`;
}

export function registerTemplateTransferRoutes(api: Hono, deps: { templateStore: TemplateStore }): void {
  const { templateStore } = deps;

  api.post('/templates/import', async (c) => {
    try {
      let text = '';
      if ((c.req.header('content-type') ?? '').toLowerCase().includes('multipart/form-data')) {
        const form = await c.req.formData();
        const file = form.get('file');
        if (!file || typeof file === 'string') return c.json({ error: 'Choose a template file' }, 400);
        if (file.size > MAX_TEMPLATE_TRANSFER_BYTES) return c.json({ error: 'Template file must be 2 MB or smaller' }, 413);
        text = await file.text();
      } else {
        const declared = Number(c.req.header('content-length') ?? 0);
        if (Number.isFinite(declared) && declared > MAX_TEMPLATE_TRANSFER_BYTES) {
          return c.json({ error: 'Template file must be 2 MB or smaller' }, 413);
        }
        text = await c.req.text();
        if (Buffer.byteLength(text) > MAX_TEMPLATE_TRANSFER_BYTES) {
          return c.json({ error: 'Template file must be 2 MB or smaller' }, 413);
        }
      }
      const template = await templateStore.saveTemplate(parseTemplateTransfer(text));
      return c.json({ template }, 201);
    } catch (error) {
      return c.json({ error: errorMessage(error) }, 400);
    }
  });

  api.post('/templates/import-nas', async (c) => {
    try {
      let body: { path?: unknown } = {};
      try {
        body = (await c.req.json()) as { path?: unknown };
      } catch {
        // fail-open: malformed JSON falls through to the missing-path validation below.
      }
      const path = typeof body.path === 'string' ? body.path.trim() : '';
      if (!path) return c.json({ error: 'Choose a template file from NAS' }, 400);
      const file = await readNasFile(path, MAX_TEMPLATE_TRANSFER_BYTES);
      const template = await templateStore.saveTemplate(parseTemplateTransfer(file.bytes.toString('utf8')));
      return c.json({ template }, 201);
    } catch (error) {
      return c.json({ error: errorMessage(error) }, 400);
    }
  });

  api.get('/templates/:id/export', async (c) => {
    try {
      const id = c.req.param('id');
      const templates = await templateStore.listTemplates(undefined, { locale: c.req.query('locale') || 'zh-CN' });
      const template = templates.find(item => item.id === id && item.source === 'custom');
      if (!template) return c.json({ error: 'Template not found' }, 404);
      c.header('Content-Disposition', `attachment; filename="template.opentv-template.json"; filename*=UTF-8''${encodeURIComponent(exportFileName(template.name))}`);
      return c.json(exportTemplateDocument(template));
    } catch (error) {
      return c.json({ error: errorMessage(error) }, 400);
    }
  });
}
