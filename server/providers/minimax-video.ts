import { setTimeout as delay } from 'node:timers/promises';
import { compatibleApiBase } from '../../shared/video-references.ts';
import { minimaxVideoApi, minimaxVideoFeatures } from '../../shared/compatible-provider.ts';
import { canonicalizeVideoMode } from '../../shared/model-capabilities.ts';
import { resolveMediaBinaries, validateMp4Buffer } from '../media/ffmpeg.ts';
import { readBoundedResponse } from '../projects/prism-templates.ts';
import { compatibleErrorDetail, compatibleFetch, compatHeaders, readCompatibleImage } from './compatible.ts';
import { readErrorBody } from './error-body.ts';
import { acceptedVideo, isSubmissionRejected, submitVideoOnce, type VideoLookup, type VideoSubmissions } from './video-submission.ts';
import { lookupVideoJob } from './video-lookup.ts';
import type { VideoGenerationRequest } from './store.ts';

type Options = VideoGenerationRequest & { providerId?: string; baseUrl: string; apiKey: string; model: string };
type BaseResp = { status_code?: number; status_msg?: string };
type TaskV1 = { task_id?: string; status?: string; file_id?: string; base_resp?: BaseResp };
type TaskV2 = { id?: string; status?: string; content?: { url?: string }; error?: unknown };

export function minimaxApiRoot(baseUrl: string): string {
  const url = new URL(compatibleApiBase(baseUrl));
  const basePath = url.pathname.replace(/\/+$/, '').replace(/\/v[12]$/i, '').replace(/\/+$/, '');
  return `${url.origin}${basePath}`;
}

function pickOption(value: string | undefined, options: string[], fallback: string, label: string): string {
  if (!value?.trim()) return fallback;
  const wanted = value.trim().toLowerCase();
  const matched = options.find(option => option.toLowerCase() === wanted);
  if (!matched) throw new Error(`Unsupported MiniMax video ${label}.`);
  return matched;
}

async function minimaxImage(input: string | Buffer): Promise<string> {
  const source = await readCompatibleImage(input);
  if (typeof source === 'string') return source;
  if (source.bytes.length > 20 * 1024 * 1024) throw new Error('MiniMax frame images must be smaller than 20 MB.');
  return `data:image/${source.format};base64,${source.bytes.toString('base64')}`;
}

function resolveMode(opts: Options): string {
  const explicit = opts.mode ? canonicalizeVideoMode(opts.mode) : undefined;
  if (explicit) return explicit;
  if (opts.lastImage) return 'first-last-frame';
  if (opts.image) return 'image-to-video';
  if (opts.referenceImages?.length) return 'reference-to-video';
  return 'text-to-video';
}

function minimaxBaseError(data: unknown, action: string, apiKey?: string): Error | undefined {
  const base = (data as { base_resp?: BaseResp } | null)?.base_resp;
  if (typeof base?.status_code === 'number' && base.status_code !== 0) {
    const raw = typeof base.status_msg === 'string' ? base.status_msg : 'request failed';
    const message = apiKey?.trim() ? raw.replaceAll(apiKey.trim(), '***') : raw;
    return new Error(`MiniMax video ${action} failed (${base.status_code}): ${message.slice(0, 300)}`);
  }
  return undefined;
}

function checkInputs(opts: Options, mode: string, maxImages: number) {
  if (Object.values(opts.extraParams ?? {}).some(value => value !== undefined)) {
    throw new Error('MiniMax video does not support extra parameters.');
  }
  if (opts.video || opts.audio) throw new Error('MiniMax video does not accept video or audio inputs.');
  const refs = opts.referenceImages?.filter(ref => ref !== opts.image && ref !== opts.lastImage) ?? [];
  if (mode !== 'reference-to-video' && refs.length) {
    throw new Error('MiniMax reference images require reference-to-video mode.');
  }
  if ((mode === 'image-to-video' || mode === 'first-last-frame') !== Boolean(opts.image)) {
    throw new Error(`Check the first frame for MiniMax ${mode}.`);
  }
  if ((mode === 'first-last-frame') !== Boolean(opts.lastImage)) {
    throw new Error(`Check the last frame for MiniMax ${mode}.`);
  }
  if (mode === 'text-to-video' && (opts.image || opts.lastImage || refs.length)) {
    throw new Error('MiniMax text-to-video does not accept frame images.');
  }
  if (mode === 'reference-to-video') {
    if (!refs.length) throw new Error('MiniMax reference-to-video requires reference images.');
    if (refs.length > maxImages) throw new Error(`MiniMax reference-to-video accepts at most ${maxImages} images.`);
  }
  if (mode === 'text-to-video' && !opts.prompt.trim()) throw new Error('MiniMax text-to-video requires a prompt.');
  return refs;
}

async function v1Payload(opts: Options) {
  const features = minimaxVideoFeatures(opts.providerId ?? '', opts.baseUrl, opts.model);
  if (!features || features.api !== 'v1') throw new Error('Unsupported MiniMax v1 video model.');
  const mode = resolveMode(opts);
  if (!features.supportedModes.includes(mode)) throw new Error(`MiniMax ${opts.model} does not support ${mode}.`);
  checkInputs(opts, mode, 1);
  const caps = features.capabilities;
  const resolution = pickOption(opts.resolution, caps.resolutions, caps.defaultResolution, 'resolution');
  const duration = opts.duration ?? caps.defaultDuration;
  if (!caps.durations.includes(duration)) throw new Error('Unsupported MiniMax video duration.');
  const payload: Record<string, unknown> = {
    model: opts.model,
    resolution: resolution.toUpperCase(),
    duration,
  };
  if (opts.prompt.trim()) payload.prompt = opts.prompt;
  if (opts.image) payload.first_frame_image = await minimaxImage(opts.image);
  if (opts.lastImage) payload.last_frame_image = await minimaxImage(opts.lastImage);
  return { url: `${minimaxApiRoot(opts.baseUrl)}/v1/video_generation`, payload };
}

async function v2Payload(opts: Options) {
  const features = minimaxVideoFeatures(opts.providerId ?? '', opts.baseUrl, opts.model);
  if (!features || features.api !== 'v2') throw new Error('Unsupported MiniMax H3 video model.');
  const mode = resolveMode(opts);
  if (!features.supportedModes.includes(mode)) throw new Error(`MiniMax ${opts.model} does not support ${mode}.`);
  const refs = checkInputs(opts, mode, features.capabilities.maxInputImages ?? 9);
  const caps = features.capabilities;
  const resolution = pickOption(opts.resolution, caps.resolutions, caps.defaultResolution, 'resolution');
  const duration = opts.duration ?? caps.defaultDuration;
  if (!caps.durations.includes(duration)) throw new Error('Unsupported MiniMax video duration.');
  const content: Array<Record<string, unknown>> = [];
  if (opts.prompt.trim()) content.push({ type: 'text', text: opts.prompt });
  if (opts.image) {
    content.push({ type: 'image_url', image_url: { url: await minimaxImage(opts.image) }, role: 'first_frame' });
  }
  if (opts.lastImage) {
    content.push({ type: 'image_url', image_url: { url: await minimaxImage(opts.lastImage) }, role: 'last_frame' });
  }
  for (const ref of refs) {
    content.push({ type: 'image_url', image_url: { url: await minimaxImage(ref) }, role: 'reference_image' });
  }
  const requestedRatio = opts.aspectRatio && opts.aspectRatio !== 'auto' ? opts.aspectRatio.trim() : undefined;
  if (requestedRatio && !caps.aspectRatios.includes(requestedRatio)) {
    throw new Error('Unsupported MiniMax video aspect ratio.');
  }
  const payload: Record<string, unknown> = {
    model: opts.model,
    content,
    duration,
    resolution: resolution.toUpperCase(),
  };
  if (mode === 'text-to-video') payload.ratio = requestedRatio ?? '16:9';
  if (typeof opts.generateAudio === 'boolean') payload.generate_audio = opts.generateAudio;
  return { url: `${minimaxApiRoot(opts.baseUrl)}/v2/video_generation`, payload };
}

async function submitTask(url: string, payload: Record<string, unknown>, opts: Options, signal: AbortSignal, rejected: () => void) {
  const response = await compatibleFetch(url, {
    method: 'POST',
    redirect: 'error',
    headers: compatHeaders(opts.apiKey, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(180_000)]),
  });
  if (!response.ok) {
    if (isSubmissionRejected(response.status)) rejected();
    const detail = compatibleErrorDetail(await readErrorBody(response, { allowText: true }), opts.apiKey);
    throw new Error(`MiniMax video submission failed (HTTP ${response.status})${detail ? `: ${detail}` : ''}`);
  }
  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    signal.throwIfAborted();
    throw error instanceof Error ? error : new Error('Invalid MiniMax video response.');
  }
  const apiError = minimaxBaseError(data, 'submission', opts.apiKey);
  if (apiError) throw apiError;
  const id = (data as { task_id?: unknown } | null)?.task_id;
  if (typeof id !== 'string' || !id.trim() || id === '.' || id === '..') {
    throw new Error('MiniMax did not return a video task ID.');
  }
  return id;
}

export async function generateMiniMaxVideo(opts: Options, accepted: VideoSubmissions) {
  const features = minimaxVideoFeatures(opts.providerId ?? '', opts.baseUrl, opts.model);
  if (!features) throw new Error('Unsupported MiniMax video model.');
  const timeout = AbortSignal.timeout(60 * 60_000);
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;
  signal.throwIfAborted();
  const { ffmpeg } = await resolveMediaBinaries();
  if (!ffmpeg) throw new Error('Install FFmpeg before generating MiniMax videos.');
  const request = features.api === 'v2' ? await v2Payload(opts) : await v1Payload(opts);
  signal.throwIfAborted();
  await opts.beforeDispatch?.();
  signal.throwIfAborted();
  const id = await submitVideoOnce(accepted, opts, 'minimax-video', JSON.stringify(request.payload),
    rejected => submitTask(request.url, request.payload, opts, signal, rejected));
  return acceptedVideo(opts, accepted, 'minimax-video', id, signal, context => lookupMiniMaxVideo(context, id, ffmpeg));
}

async function readJson(response: Response, signal: AbortSignal, label: string): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    signal.throwIfAborted();
    throw error instanceof Error ? error : new Error(`Invalid MiniMax ${label} response.`);
  }
}

async function downloadVideo(url: string, signal: AbortSignal, ffmpeg: string): Promise<Buffer> {
  const parsed = URL.parse(url);
  if (!parsed || !['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error('MiniMax returned an invalid video URL.');
  }
  const response = await compatibleFetch(parsed.href, { signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]) });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`MiniMax video download failed (HTTP ${response.status}).`);
  }
  const buffer = await readBoundedResponse(response, 256 * 1024 * 1024);
  await validateMp4Buffer(buffer, ffmpeg, signal);
  return buffer;
}

async function lookupV1(opts: VideoLookup, id: string, ffmpeg: string): Promise<Buffer | undefined> {
  const { signal } = opts;
  const root = minimaxApiRoot(opts.baseUrl);
  let fileId: string | undefined;
  for (;;) {
    const task = await lookupVideoJob<TaskV1>(
      `${root}/v1/query/video_generation?task_id=${encodeURIComponent(id)}`,
      opts.apiKey, signal, 5000, 60_000,
      async response => {
        if (!response.ok) {
          await response.body?.cancel();
          throw new Error(`MiniMax video query failed (HTTP ${response.status}).`);
        }
        const data = await readJson(response, signal, 'video query');
        const apiError = minimaxBaseError(data, 'generation', opts.apiKey);
        if (apiError) throw apiError;
        return data as TaskV1;
      },
      opts.once,
    );
    if (task.task_id !== undefined && task.task_id !== id) throw new Error('Mismatched MiniMax video task ID.');
    const status = (task.status ?? '').toLowerCase();
    if (status === 'success') {
      if (typeof task.file_id !== 'string' || !task.file_id.trim()) throw new Error('MiniMax video succeeded without a file_id.');
      fileId = task.file_id;
      break;
    }
    if (['fail', 'failed', 'error'].includes(status)) {
      await opts.update('failed');
      if (opts.once) return;
      const error = new Error('MiniMax video generation failed.');
      opts.onTerminalError?.(error);
      throw error;
    }
    if (opts.once) return;
    if (!['preparing', 'queueing', 'processing', 'queued', 'running', 'pending'].includes(status)) {
      throw new Error(`Unknown MiniMax video status: ${task.status ?? ''}`);
    }
    await opts.onProgress?.(task.status ?? status);
    await delay(5000, undefined, { signal });
  }
  const retrieve = await compatibleFetch(`${root}/v1/files/retrieve?file_id=${encodeURIComponent(fileId!)}`, {
    headers: compatHeaders(opts.apiKey),
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
  });
  if (!retrieve.ok) {
    await retrieve.body?.cancel();
    throw new Error(`MiniMax file retrieve failed (HTTP ${retrieve.status}).`);
  }
  const body = await readJson(retrieve, signal, 'file retrieve') as { file?: { download_url?: unknown }; base_resp?: BaseResp } | null;
  const apiError = minimaxBaseError(body, 'file retrieve', opts.apiKey);
  if (apiError) throw apiError;
  await opts.update('succeeded');
  const url = body?.file?.download_url;
  if (typeof url !== 'string' || !url.trim()) throw new Error('MiniMax file retrieve did not return a download URL.');
  return downloadVideo(url, signal, ffmpeg);
}

async function lookupV2(opts: VideoLookup, id: string, ffmpeg: string): Promise<Buffer | undefined> {
  const { signal } = opts;
  const root = minimaxApiRoot(opts.baseUrl);
  for (;;) {
    const data = await lookupVideoJob<{ task?: TaskV2 } & TaskV2>(
      `${root}/v2/query/video_generation/${encodeURIComponent(id)}`,
      opts.apiKey, signal, 5000, 60_000,
      async response => {
        if (!response.ok) {
          await response.body?.cancel();
          throw new Error(`MiniMax video query failed (HTTP ${response.status}).`);
        }
        const body = await readJson(response, signal, 'video query');
        const apiError = minimaxBaseError(body, 'generation', opts.apiKey);
        if (apiError) throw apiError;
        return body as { task?: TaskV2 } & TaskV2;
      },
      opts.once,
    );
    const task = (data?.task ?? data) as TaskV2 | undefined;
    if (task?.id !== undefined && task.id !== id) throw new Error('Mismatched MiniMax video task ID.');
    const status = (task?.status ?? '').toLowerCase();
    if (status === 'succeeded' || status === 'success') {
      await opts.update('succeeded');
      const url = task?.content?.url;
      if (typeof url !== 'string' || !url.trim()) throw new Error('MiniMax video succeeded without a video URL.');
      return downloadVideo(url, signal, ffmpeg);
    }
    if (['failed', 'fail', 'cancelled', 'canceled', 'expired', 'error'].includes(status)) {
      await opts.update('failed');
      if (opts.once) return;
      const detail = task?.error ? ` ${compatibleErrorDetail(task, opts.apiKey)}` : '';
      const error = new Error(`MiniMax video generation failed${detail}.`);
      opts.onTerminalError?.(error);
      throw error;
    }
    if (opts.once) return;
    if (!['queued', 'pending', 'running', 'processing', 'preparing', 'queueing'].includes(status)) {
      throw new Error(`Unknown MiniMax video status: ${task?.status ?? ''}`);
    }
    await opts.onProgress?.(task?.status ?? status);
    await delay(5000, undefined, { signal });
  }
}

export async function lookupMiniMaxVideo(opts: VideoLookup, id: string, ffmpeg: string) {
  const api = minimaxVideoApi(opts.model);
  if (api === 'v2') return lookupV2(opts, id, ffmpeg);
  if (api === 'v1') return lookupV1(opts, id, ffmpeg);
  throw new Error(`Unsupported MiniMax video model: ${opts.model}`);
}
