import { createHash } from 'node:crypto';
import type { ModelDescriptor, ProviderConfig } from '../../shared/types.ts';

export const V_SCHEDULER_PROVIDER_ID = 'v-scheduler';

type Env = Record<string, string | undefined>;

function envValue(env: Env): string {
  const raw = env.V_SCHEDULER_URL?.trim() || env.V_SCHEDULER_BASE_URL?.trim() || 'http://v-scheduler:8080';
  return raw.replace(/\/+$/, '');
}

/** Origin of the V-Scheduler gateway (without `/v1`). */
export function vSchedulerOrigin(env: Env = process.env): string {
  const raw = envValue(env);
  const url = URL.parse(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`);
  if (!url) return raw;
  url.pathname = url.pathname.replace(/\/v1\/?$/i, '');
  return url.href.replace(/\/+$/, '');
}

/** OpenAI-compatible base URL used by the provider. */
export function vSchedulerApiBaseUrl(env: Env = process.env): string {
  return `${vSchedulerOrigin(env)}/v1`;
}

export function vSchedulerCatalogUrl(env: Env = process.env): string {
  return `${vSchedulerOrigin(env)}/api/v1/models`;
}

function normalizeEndpoint(value: unknown): string {
  return String(value ?? '').trim().toLowerCase().replaceAll('-', '_').replace(/^\/?(?:v1\/)?/, '');
}

interface CatalogRow {
  qualified?: unknown;
  id?: unknown;
  name?: unknown;
  kind?: unknown;
  endpoints?: unknown;
  capabilities?: unknown;
}

type VModality = 'text' | 'image' | 'video' | 'audio';

function classifyRow(row: CatalogRow): { id: string; name: string; modality: VModality; edit: boolean; vision: boolean } | undefined {
  const id = String(row.qualified ?? row.id ?? '').trim();
  if (!id) return undefined;
  const name = typeof row.name === 'string' && row.name.trim() ? row.name.trim() : id;
  const endpoints = (Array.isArray(row.endpoints) ? row.endpoints : []).map(normalizeEndpoint);
  const caps = (Array.isArray(row.capabilities) ? row.capabilities : []).map(normalizeEndpoint);
  const kind = normalizeEndpoint(row.kind);
  const has = (list: string[], ...values: string[]) => values.some(v => list.includes(v));
  if (has(caps, 'ocr') || has(endpoints, 'ocr', 'ml/predictions') || has([kind], 'embedding', 'rerank', 'ocr', 'audio_speech_to_text', 'asr')
      || has([kind], 'speech_to_text', 'transcription')) return undefined;
  if (has(endpoints, 'audio/speech') || has([kind], 'tts', 'text_to_speech')) {
    return { id, name, modality: 'audio', edit: false, vision: false };
  }
  if (has(endpoints, 'videos/generations', 'video_generation', 'videos') || has([kind], 'video_generation', 'video')) {
    return { id, name, modality: 'video', edit: false, vision: false };
  }
  if (has(endpoints, 'images/generations', 'image_generation', 'images') || has([kind], 'image_generation', 'image')) {
    return { id, name, modality: 'image', edit: has(endpoints, 'images/edits', 'images/edits') || has(caps, 'image_edit', 'image_editing'), vision: false };
  }
  if (has(endpoints, 'chat_completions', 'chat/completions', 'chat', 'responses', 'response', 'messages')
      || has([kind], 'chat', 'completion', 'text', 'llm')
      || (endpoints.length === 0 && caps.some(c => ['chat', 'tools', 'thinking', 'vision'].includes(c)))
      || (endpoints.length === 0 && (kind === 'unknown' || kind === ''))) {
    return { id, name, modality: 'text', edit: false, vision: has(caps, 'vision') };
  }
  return undefined;
}

function descriptorFor(row: { id: string; name: string; modality: VModality; edit: boolean; vision: boolean }, providerId: string): ModelDescriptor {
  const base = {
    id: row.id,
    name: row.name,
    displayName: row.name,
    providerId,
    providerKind: 'openai-compatible' as const,
    costTier: 'standard' as const,
  };
  if (row.modality === 'text') {
    return {
      ...base,
      modality: 'text',
      categories: ['LLM'],
      supportedModes: [],
      compatible: {
        source: 'catalog',
        protocol: 'chat-completions',
        declared: { modality: 'text', protocol: 'chat-completions' },
      },
      capabilities: { maxInputImages: row.vision ? 6 : 0, supportsImageEdits: false },
    };
  }
  if (row.modality === 'image') {
    const modes = row.edit ? ['text-to-image', 'image-to-image'] : ['text-to-image'];
    return {
      ...base,
      modality: 'image',
      categories: modes.map(mode => mode.toUpperCase()),
      supportedModes: modes,
      supportsReferenceImages: row.edit,
      compatible: {
        source: 'catalog',
        protocol: 'images',
        declared: {
          modality: 'image',
          protocol: 'images',
          supportedModes: modes,
          supportsImageEdits: row.edit,
          maxInputImages: row.edit ? 4 : 0,
        },
      },
      capabilities: { supportsImageEdits: row.edit, maxInputImages: row.edit ? 4 : 0 },
    };
  }
  if (row.modality === 'video') {
    return {
      ...base,
      modality: 'video',
      categories: ['TEXT-TO-VIDEO', 'IMAGE-TO-VIDEO'],
      supportedModes: ['text-to-video', 'image-to-video'],
      supportsReferenceImages: false,
      supportsAudioOutput: false,
      compatible: {
        source: 'catalog',
        protocol: 'openai-videos',
        declared: {
          modality: 'video',
          protocol: 'openai-videos',
          supportedModes: ['text-to-video', 'image-to-video'],
          supportsFirstFrame: true,
          maxInputImages: 1,
          supportsAudioOutput: false,
        },
      },
      capabilities: {
        aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
        resolutions: ['480p', '720p', '1080p'],
        durations: [4, 5, 6, 8, 10],
        defaultDuration: 5,
        defaultResolution: '720p',
        maxInputImages: 1,
      },
    };
  }
  return {
    ...base,
    modality: 'audio',
    categories: ['TEXT-TO-SPEECH'],
    supportedModes: ['text-to-speech'],
    supportsAudioOutput: true,
    compatible: {
      source: 'catalog',
      protocol: 'openai-speech',
      declared: { modality: 'audio', protocol: 'openai-speech', audioTask: 'speech', supportsAudioOutput: true },
    },
    capabilities: { maxInputImages: 0 },
  };
}

const cache = new Map<string, { at: number; models: ModelDescriptor[] }>();
const CACHE_TTL_MS = 60_000;

export async function listVSchedulerModels(
  provider: Pick<ProviderConfig, 'id' | 'apiKey'>,
  opts: { signal?: AbortSignal; forceRefresh?: boolean } = {},
): Promise<ModelDescriptor[]> {
  const token = provider.apiKey?.trim();
  if (!token) return [];
  const url = vSchedulerCatalogUrl();
  const key = createHash('sha256').update(`${url}\n${token}`).digest('hex');
  const cached = cache.get(key);
  if (!opts.forceRefresh && cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.models;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    signal: opts.signal ?? AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(`V-Scheduler catalog failed (HTTP ${response.status})`);
  }
  const payload = await response.json() as { models?: unknown };
  const rows = Array.isArray(payload?.models) ? payload.models as CatalogRow[] : [];
  const seen = new Set<string>();
  const models: ModelDescriptor[] = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const info = classifyRow(row);
    if (!info) continue;
    const uniqueKey = `${info.modality}:${info.id}`;
    if (seen.has(uniqueKey)) continue;
    seen.add(uniqueKey);
    models.push(descriptorFor(info, provider.id));
  }
  cache.set(key, { at: Date.now(), models });
  return models;
}
