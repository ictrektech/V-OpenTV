import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import type { LocalAgentInfo } from '../../shared/types.ts';
import type { AgentSession } from '../../shared/types.ts';
import { turnToken } from '../local-auth.ts';
import { viviHarnessBaseUrl, viviHarnessMcpOrigin } from '../vos-env.ts';
import { detectViviAgents } from '../vos-agents.ts';
import type { ProviderAdapterCallbacks } from './adapters.ts';

export const VIVI_HARNESS_AGENT_ID = 'vivi-harness';
const API_PREFIX = '/__vh/api/v1';
const THREAD_PREFIX = 'vivi:';
const TARGET_JSON_BYTES = 7800;
const MAX_USER_REQUEST_BYTES = 5200;

export interface ViviHarnessTurnOptions {
  session: Pick<AgentSession, 'id' | 'threadId' | 'mode' | 'agentId'>;
  prompt: string;
  instructions: string;
  mcpUrl?: string;
  signal?: AbortSignal;
  callbacks: Pick<ProviderAdapterCallbacks, 'onThreadId' | 'onStatus' | 'onMessageDelta' | 'onMessageComplete'>;
  token?: string;
  baseUrl?: string;
  mcpOrigin?: string;
  fetchImpl?: typeof fetch;
  pollMs?: number;
  idleTimeoutMs?: number;
  maxTurnMs?: number;
  startupTimeoutMs?: number;
  messageId?: string;
}

function apiUrl(baseUrl: string, path: string): string {
  return baseUrl.replace(/\/+$/, '') + API_PREFIX + path;
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new Error('Agent conversation stopped');
}

function safeSliceStart(text: string, maxBytes: number): string {
  return Buffer.from(text, 'utf8').subarray(0, maxBytes).toString('utf8').replace(/\uFFFD+$/g, '');
}

function safeSliceEnd(text: string, maxBytes: number): string {
  return Buffer.from(text, 'utf8').subarray(Math.max(0, Buffer.byteLength(text) - maxBytes)).toString('utf8').replace(/^\uFFFD+/g, '');
}

function clipMiddle(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text;
  const half = Math.max(200, Math.floor(maxBytes / 2));
  return `${safeSliceStart(text, half)}\n...[context trimmed to fit ViviHarness 8 KiB limit]...\n${safeSliceEnd(text, maxBytes - half)}`;
}

function payloadBytes(requestId: string, text: string): number {
  return Buffer.byteLength(JSON.stringify({ requestId, text }), 'utf8');
}

export function buildViviHarnessPrompt(input: { prompt: string; instructions: string; mcpGuide?: string; requestId: string }): string {
  const userBlock = input.prompt.match(/<user_request>[\s\S]*<\/user_request>/)?.[0] ?? input.prompt;
  const envBlock = input.prompt.match(/<environment>[\s\S]*?<\/environment>/)?.[0] ?? '';
  const guide = input.mcpGuide?.trim() ? `\n\n${input.mcpGuide.trim()}` : '';
  const header = 'OpenTV director turn (executed via ViviHarness). Follow <user_request> as the current task.\n';
  const fitUser = clipMiddle(userBlock, MAX_USER_REQUEST_BYTES);
  const base = `${header}${fitUser}${envBlock ? `\n${envBlock}` : ''}${guide}`;

  let text = base;
  const remaining = TARGET_JSON_BYTES - payloadBytes(input.requestId, base);
  if (remaining > 600) {
    const ruleBudget = Math.min(remaining - 120, 1800);
    const rules = clipMiddle(input.instructions.trim(), ruleBudget);
    text = `${base}\n\nDirector rules:\n${rules}`;
  }
  while (payloadBytes(input.requestId, text) > TARGET_JSON_BYTES && text.length > 256) {
    const excess = payloadBytes(input.requestId, text) - TARGET_JSON_BYTES;
    text = safeSliceStart(text, Math.max(200, Buffer.byteLength(text, 'utf8') - excess - 64));
  }
  return text;
}

export function buildViviMcpGuide(mcpUrl?: string, mcpOrigin?: string): string {
  if (!mcpUrl) return '';
  const parsed = URL.parse(mcpUrl);
  const token = turnToken(mcpUrl);
  if (!parsed || !token) return '';
  const origin = (mcpOrigin || viviHarnessMcpOrigin()).replace(/\/+$/, '');
  const remoteUrl = `${origin}${parsed.pathname || '/mcp'}${parsed.search}`;
  return [
    'OpenTV canvas MCP endpoint (streamable HTTP JSON-RPC, reachable from your bash shell over HTTP):',
    `URL: ${remoteUrl}`,
    `Headers: Authorization: Bearer ${token} | Content-Type: application/json | Accept: application/json, text/event-stream`,
    'Use OpenTV tools through this MCP endpoint for canvas operations (do not edit OpenTV project files directly):',
    '1. POST initialize: {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"vivi-harness","version":"1.0"}}}. Save the `mcp-session-id` response header.',
    '2. POST {"jsonrpc":"2.0","method":"notifications/initialized"} with the `mcp-session-id` header.',
    '3. Run tools/list, then tools/call ({"jsonrpc":"2.0","id":N,"method":"tools/call","params":{"name":"TOOL","arguments":{...}}}), always with the `mcp-session-id` header. Parse JSON bodies or SSE `data:` lines for the JSON-RPC result.',
  ].join('\n');
}

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  try {
    const value = await res.json() as unknown;
    return value && typeof value === 'object' ? value as Record<string, unknown> : {};
  } catch {
    // fail-open: status-only error bodies are surfaced through HTTP status codes.
    return {};
  }
}

class ViviApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code = '', message?: string) {
    super(message || viviErrorMessage(status, code));
    this.name = 'ViviApiError';
    this.status = status;
    this.code = code;
  }
}

function viviErrorMessage(status: number, code: string): string {
  if (status === 401 || code === 'invalid-token') return 'ViviHarness authentication failed: the VOS token is invalid. Reload and sign in again.';
  if (status === 403) return 'This VOS account is not allowed to access ViviHarness (403).';
  if (status === 413 || code === 'body-too-large') return 'Context exceeds the ViviHarness 8 KiB request limit; shorten it and retry.';
  if (status === 422) return 'ViviHarness rejected the turn; check workspace and default model settings in ViviHarness.';
  return `ViviHarness request failed (HTTP ${status}${code ? `: ${code}` : ''}).`;
}

async function requestJson(options: {
  fetchImpl: typeof fetch;
  url: string;
  method: 'GET' | 'POST';
  token: string;
  body?: unknown;
  signal: AbortSignal;
  timeoutMs?: number;
}): Promise<{ status: number; data: Record<string, unknown> }> {
  const { fetchImpl, url, method, token, body, signal, timeoutMs = 20_000 } = options;
  throwIfAborted(signal);
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
    });
  } catch {
    throwIfAborted(signal);
    throw new ViviApiError(503, '', 'Cannot reach the ViviHarness gateway or the request timed out');
  }
  const data = await readJsonSafe(res);
  if (!res.ok) {
    const rawCode = data.error;
    const code = typeof rawCode === 'string' && /^[\w-]{1,64}$/.test(rawCode) ? rawCode : '';
    throw new ViviApiError(res.status, code);
  }
  return { status: res.status, data };
}

function isRetryable(error: unknown): boolean {
  if (error instanceof ViviApiError) {
    return error.status === 409 || error.status === 502 || error.status === 503 || error.status === 504;
  }
  return true;
}

async function requestWithRetry(options: {
  fetchImpl: typeof fetch;
  url: string;
  method: 'GET' | 'POST';
  token: string;
  body?: unknown;
  signal: AbortSignal;
  retryUntilMs: number;
  label: string;
}): Promise<Record<string, unknown>> {
  const { retryUntilMs, signal, label } = options;
  let lastError: unknown;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      return (await requestJson(options)).data;
    } catch (error) {
      lastError = error;
      throwIfAborted(signal);
      if (!isRetryable(error)) throw error;
    }
    const now = Date.now();
    if (now >= retryUntilMs) break;
    const waitMs = Math.min(5000, 1000 + attempt * 500, Math.max(200, retryUntilMs - now));
    await delay(waitMs, undefined, { signal });
  }
  if (lastError instanceof ViviApiError) throw lastError;
  throw new Error(`${label} startup timed out; retry shortly.`);
}

async function probeGateway(baseUrl: string, fetchImpl: typeof fetch, timeoutMs = 3000): Promise<boolean> {
  try {
    const res = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/__vh/health`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return false;
    }
    const body = await res.json() as { ok?: unknown } | null;
    return Boolean(body && body.ok !== false);
  } catch {
    // fail-open: an unreachable or unhealthy gateway is simply not shown.
    return false;
  }
}

export async function discoverViviHarnessAgent(options: {
  token?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
} = {}): Promise<LocalAgentInfo | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = (options.baseUrl || viviHarnessBaseUrl()).replace(/\/+$/, '');
  if (!await probeGateway(baseUrl, fetchImpl)) return null;

  let version: string | undefined;
  try {
    const apps = await detectViviAgents(options.token, fetchImpl);
    version = apps.find(app => app.id === 'v-harness')?.version;
  } catch {
    // fail-open: version metadata is optional once gateway health succeeded.
    version = undefined;
  }

  const ready = Boolean(options.token);
  return {
    id: VIVI_HARNESS_AGENT_ID,
    label: 'ViviHarness',
    bin: 'v-harness',
    installed: true,
    ...(version ? { version } : {}),
    auth: ready ? 'ready' : 'missing',
    probeState: ready ? 'ready' : 'auth_required',
    models: ['default'],
    modelItems: [{ id: 'default', label: 'Default model (ViviHarness settings)', source: 'cli' }],
    supportsMcp: true,
    icon: 'vivi-harness',
    description: 'VOS ViviHarness remote agent (uses this account default model, plugins and VOS skills).',
    website: '/app/com.ictrek.v-harness',
    checkedAt: new Date().toISOString(),
  };
}

export async function inspectViviHarnessAgent(
  token: string | undefined,
  options: { baseUrl?: string; fetchImpl?: typeof fetch } = {},
): Promise<LocalAgentInfo> {
  const found = await discoverViviHarnessAgent({ ...options, token });
  if (found) return found;
  return {
    id: VIVI_HARNESS_AGENT_ID,
    label: 'ViviHarness',
    bin: 'v-harness',
    installed: false,
    auth: token ? 'unknown' : 'missing',
    probeState: 'failed',
    models: ['default'],
    modelItems: [{ id: 'default', label: 'Default model (ViviHarness settings)', source: 'cli' }],
    supportsMcp: true,
    icon: 'vivi-harness',
    discoveryError: 'ViviHarness gateway is unreachable on this VOS host.',
    checkedAt: new Date().toISOString(),
  };
}

export async function runViviHarnessTurn(options: ViviHarnessTurnOptions): Promise<void> {
  const token = options.token;
  if (!token) throw new Error('ViviHarness requires an active VOS token. Reload the page and sign in again.');
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = (options.baseUrl || viviHarnessBaseUrl()).replace(/\/+$/, '');
  const signal = options.signal ?? new AbortController().signal;
  const pollMs = options.pollMs ?? 2000;
  const idleTimeoutMs = options.idleTimeoutMs ?? 6 * 60_000;
  const maxTurnMs = options.maxTurnMs ?? 15 * 60_000;
  const startupTimeoutMs = options.startupTimeoutMs ?? 90_000;
  const messageId = options.messageId || randomUUID();

  await options.callbacks.onStatus('connecting', 'ViviHarness');
  let remoteSessionId = sessionRemoteId(options.session.threadId);
  if (!remoteSessionId) {
    const created = await requestWithRetry({
      fetchImpl,
      url: apiUrl(baseUrl, '/sessions'),
      method: 'POST',
      token,
      body: {},
      signal,
      retryUntilMs: Date.now() + startupTimeoutMs,
      label: 'ViviHarness session',
    });
    const id = created.sessionId;
    if (typeof id !== 'string' || !id) throw new Error('ViviHarness session creation returned no sessionId.');
    remoteSessionId = id;
    await options.callbacks.onThreadId(`${THREAD_PREFIX}${remoteSessionId}`);
  }

  const baseline = await requestJson({
    fetchImpl,
    url: apiUrl(baseUrl, `/sessions/${encodeURIComponent(remoteSessionId)}/events`),
    method: 'GET',
    token,
    signal,
  });
  const baselineCursor = typeof baseline.data.cursor === 'number' ? baseline.data.cursor : -1;

  const requestId = randomUUID();
  const mcpGuide = options.session.mode === 'plan' ? '' : buildViviMcpGuide(options.mcpUrl, options.mcpOrigin);
  const text = buildViviHarnessPrompt({
    prompt: options.prompt,
    instructions: options.session.mode === 'plan'
      ? `Plan only. Do not modify files or call mutating tools.\n${options.instructions}`
      : options.instructions,
    mcpGuide,
    requestId,
  });

  await requestWithRetry({
    fetchImpl,
    url: apiUrl(baseUrl, `/sessions/${encodeURIComponent(remoteSessionId)}/prompts`),
    method: 'POST',
    token,
    body: { text, requestId },
    signal,
    retryUntilMs: Date.now() + startupTimeoutMs,
    label: 'ViviHarness prompt',
  });

  await options.callbacks.onStatus('thinking', 'ViviHarness');
  const startedAt = Date.now();
  let lastProgressAt = startedAt;
  let fullText = '';
  const seenSeqs = new Set<number>();

  while (true) {
    throwIfAborted(signal);
    if (Date.now() - startedAt > maxTurnMs) {
      throw new Error('ViviHarness turn timed out; the session may still be running in ViviHarness.');
    }
    try {
      await delay(pollMs, undefined, { signal });
    } catch {
      throwIfAborted(signal);
      throw new Error('Agent conversation stopped');
    }

    let page: Record<string, unknown>;
    try {
      page = (await requestJson({
        fetchImpl,
        url: apiUrl(baseUrl, `/sessions/${encodeURIComponent(remoteSessionId)}/events`),
        method: 'GET',
        token,
        signal,
      })).data;
    } catch (error) {
      throwIfAborted(signal);
      if (Date.now() - lastProgressAt > idleTimeoutMs || (error instanceof ViviApiError && error.status === 401)) {
        throw error;
      }
      continue;
    }

    const events = Array.isArray(page.events) ? page.events : [];
    const fresh = events
      .filter((ev): ev is Record<string, unknown> => Boolean(ev && typeof ev === 'object'))
      .filter(ev => typeof ev.seq === 'number' && ev.seq > baselineCursor && !seenSeqs.has(ev.seq))
      .sort((a, b) => Number(a.seq) - Number(b.seq));
    for (const ev of fresh) {
      seenSeqs.add(Number(ev.seq));
      lastProgressAt = Date.now();
      if (ev.type === 'assistant-text' && typeof ev.text === 'string' && ev.text) {
        const piece = fullText ? `\n\n${ev.text}` : ev.text;
        fullText += piece;
        await options.callbacks.onMessageDelta(messageId, piece, 'final_answer');
      }
      if (ev.type === 'turn-ended') {
        const outcome = typeof ev.outcome === 'string' ? ev.outcome : 'other';
        if (outcome === 'completed') {
          await options.callbacks.onMessageComplete(messageId, fullText, 'final_answer');
          return;
        }
        if (outcome === 'max-tokens') {
          await options.callbacks.onMessageComplete(messageId, `${fullText}\n\n(Response reached the ViviHarness output token limit)`, 'final_answer');
          return;
        }
        if (outcome === 'blocked') {
          throw new Error('ViviHarness paused at an approval or policy boundary; continue this session in ViviHarness.');
        }
        throw new Error(`ViviHarness turn did not complete (${outcome}); check model settings or retry.`);
      }
    }

    if (Date.now() - lastProgressAt > idleTimeoutMs) {
      throw new Error('ViviHarness reported no progress for too long; the task may still run in ViviHarness.');
    }
  }
}

function sessionRemoteId(threadId?: string): string | undefined {
  if (!threadId?.startsWith(THREAD_PREFIX)) return undefined;
  const id = threadId.slice(THREAD_PREFIX.length);
  return id && /^[\w-]{1,128}$/.test(id) ? id : undefined;
}

export async function mergeViviHarnessAgents(list: LocalAgentInfo[], token?: string): Promise<LocalAgentInfo[]> {
  try {
    const vivi = await discoverViviHarnessAgent({ token });
    return vivi ? [vivi, ...list.filter(agent => agent.id !== VIVI_HARNESS_AGENT_ID)] : list;
  } catch {
    // Discovery failures must never hide built-in local agents.
    return list;
  }
}
