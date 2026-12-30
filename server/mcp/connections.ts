import { createHash } from 'node:crypto';
import type { Hono } from 'hono';
import { sessions } from './http-sessions.ts';
import type { OpenTvMcpTokenStore } from './mcp-tokens.ts';
import type { VosAuth } from '../vos-auth.ts';

const CONNECTION_TTL_MS = 24 * 60 * 60_000;
const ACTIVE_WINDOW_MS = 5 * 60_000;
const MAX_CONNECTIONS = 50;

export interface McpConnectionSnapshot {
  id: string;
  clientApp: string;
  clientName?: string;
  clientVersion?: string;
  username?: string;
  via: 'mcp-token' | 'vos-token' | 'local';
  firstSeenAt: number;
  lastSeenAt: number;
  requests: number;
  toolCalls: number;
  lastTool?: string;
  active: boolean;
}

interface StoredConnection {
  id: string;
  ownerKey?: string;
  username?: string;
  via: McpConnectionSnapshot['via'];
  clientApp: string;
  clientName?: string;
  clientVersion?: string;
  firstSeenAt: number;
  lastSeenAt: number;
  requests: number;
  toolCalls: number;
  lastTool?: string;
}

export interface McpConnectionOwner {
  key?: string;
  username?: string;
}

interface ParsedMessage {
  method?: unknown;
  params?: {
    clientInfo?: { name?: unknown; version?: unknown };
    name?: unknown;
  };
}

function normalizedAppName(clientName: string): string {
  return clientName.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'unknown';
}

/**
 * Tracks which external clients connected to the MCP endpoint.
 *
 * The MCP protocol already carries clientInfo on initialize, but OpenTV used to
 * keep it only for a single tool-call event. Records are scoped by the VOS
 * owner key so the settings page only lists the current user's clients.
 */
export class McpConnectionRegistry {
  private readonly records = new Map<string, StoredConnection>();
  private readonly now: () => number;

  constructor(options?: { now?: () => number }) {
    this.now = options?.now ?? Date.now;
  }

  async observe<T extends Response>(
    req: Request,
    owner: McpConnectionOwner | undefined,
    run: () => Promise<T>,
  ): Promise<T> {
    const messages: ParsedMessage[] = [];
    if (req.method === 'POST' && (req.headers.get('content-type') ?? '').toLowerCase().includes('application/json')) {
      try {
        const parsed: unknown = await req.clone().json();
        if (Array.isArray(parsed)) messages.push(...(parsed as ParsedMessage[]));
        else if (parsed && typeof parsed === 'object') messages.push(parsed as ParsedMessage);
      } catch {
        // Malformed JSON is rejected by the MCP handler; nothing to record.
      }
    }
    let clientName: string | undefined;
    let clientVersion: string | undefined;
    const tools: string[] = [];
    for (const message of messages) {
      if (!message || typeof message !== 'object') continue;
      if (message.method === 'initialize' && message.params?.clientInfo) {
        const info = message.params.clientInfo;
        if (typeof info.name === 'string' && info.name.trim()) clientName = info.name.trim().slice(0, 120);
        if (typeof info.version === 'string' && info.version.trim()) clientVersion = info.version.trim().slice(0, 60);
      }
      if (message.method === 'tools/call' && typeof message.params?.name === 'string') {
        tools.push(message.params.name.slice(0, 120));
      }
    }

    const response = await run();
    const requestSession = req.headers.get('mcp-session-id')?.trim() ?? '';
    const responseSession = response.headers.get('mcp-session-id')?.trim() ?? '';
    const sessionId = responseSession || requestSession;
    if (req.method === 'DELETE' && response.ok) {
      if (sessionId) this.records.delete(sessionId);
      return response;
    }

    const bearer = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1]?.trim() ?? '';
    const fingerprint = bearer ? createHash('sha256').update(bearer).digest('hex').slice(0, 16) : '';
    const id = sessionId || `token:${fingerprint || owner?.key || 'anonymous'}`;
    const existing = this.records.get(id);
    const now = this.now();
    const sessionClientApp = sessionId ? sessions.get(sessionId)?.clientApp : undefined;
    const record: StoredConnection = {
      id,
      ownerKey: owner?.key ?? existing?.ownerKey,
      username: owner?.username ?? existing?.username,
      via: bearer.startsWith('otv_mcp_') ? 'mcp-token' : bearer ? 'vos-token' : existing?.via ?? 'local',
      clientApp: sessionClientApp ?? existing?.clientApp ?? (clientName ? normalizedAppName(clientName) : 'unknown'),
      clientName: clientName ?? existing?.clientName,
      clientVersion: clientVersion ?? existing?.clientVersion,
      firstSeenAt: existing?.firstSeenAt ?? now,
      lastSeenAt: now,
      requests: (existing?.requests ?? 0) + (req.method === 'POST' ? 1 : 0),
      toolCalls: (existing?.toolCalls ?? 0) + tools.length,
      lastTool: tools.length ? tools[tools.length - 1] : existing?.lastTool,
    };
    this.records.set(id, record);
    this.prune(now);
    return response;
  }

  private prune(now: number): void {
    for (const [id, record] of this.records) {
      if (now - record.lastSeenAt > CONNECTION_TTL_MS) this.records.delete(id);
    }
    if (this.records.size <= MAX_CONNECTIONS) return;
    const oldest = [...this.records.values()].sort((a, b) => a.lastSeenAt - b.lastSeenAt);
    for (const record of oldest.slice(0, this.records.size - MAX_CONNECTIONS)) {
      this.records.delete(record.id);
    }
  }

  list(ownerKey?: string): McpConnectionSnapshot[] {
    const now = this.now();
    this.prune(now);
    return [...this.records.values()]
      .filter(record => ownerKey === undefined || record.ownerKey === ownerKey)
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .map(record => ({
        id: record.id,
        clientApp: record.clientApp,
        ...(record.clientName ? { clientName: record.clientName } : {}),
        ...(record.clientVersion ? { clientVersion: record.clientVersion } : {}),
        ...(record.username ? { username: record.username } : {}),
        via: record.via,
        firstSeenAt: record.firstSeenAt,
        lastSeenAt: record.lastSeenAt,
        requests: record.requests,
        toolCalls: record.toolCalls,
        ...(record.lastTool ? { lastTool: record.lastTool } : {}),
        active: sessions.has(record.id) || now - record.lastSeenAt <= ACTIVE_WINDOW_MS,
      }));
  }

  disconnect(id: string, ownerKey?: string): boolean {
    const record = this.records.get(id);
    if (record && ownerKey !== undefined && record.ownerKey !== ownerKey) return false;
    const session = sessions.get(id);
    if (!record && !session) return false;
    if (session) {
      for (const pending of session.pending.values()) pending.abort();
      sessions.delete(id);
    }
    this.records.delete(id);
    return true;
  }
}

export function registerMcpAccessRoutes(api: Hono, deps: {
  vosMode: boolean;
  vosAuth?: VosAuth;
  mcpTokens: OpenTvMcpTokenStore;
  connections: McpConnectionRegistry;
}): void {
  const { vosMode, vosAuth, mcpTokens, connections } = deps;

  api.post('/mcp/token/rotate', async (c) => {
    if (!vosMode || !vosAuth) return c.json({ error: 'MCP token rotation requires VOS mode' }, 400);
    const bearer = /^Bearer\s+(.+)$/i.exec(c.req.header('authorization') ?? '')?.[1]?.trim() ?? '';
    if (bearer.startsWith('otv_mcp_')) {
      const issued = await mcpTokens.rotateToken(bearer);
      if (!issued) return c.json({ error: 'Invalid or expired MCP token' }, 401, { 'Cache-Control': 'no-store' });
      c.header('Cache-Control', 'no-store');
      return c.json({ ok: true, token: issued.token, tokenExpiresAt: new Date(issued.expiresAt).toISOString() });
    }
    const identity = vosAuth.identityFor(c.req.raw);
    if (!identity?.token) return c.json({ error: 'A VOS session token is required to rotate MCP tokens' }, 403);
    const issued = await mcpTokens.rotate(identity);
    c.header('Cache-Control', 'no-store');
    return c.json({ ok: true, token: issued.token, tokenExpiresAt: new Date(issued.expiresAt).toISOString() });
  });

  api.post('/mcp/connections/:id/disconnect', async (c) => {
    const identity = vosAuth?.identityFor(c.req.raw);
    if (vosMode && !identity?.key) return c.json({ error: 'Authentication required' }, 401);
    const removed = connections.disconnect(c.req.param('id'), vosMode ? identity?.key : undefined);
    if (!removed) return c.json({ error: 'Connection not found' }, 404);
    return c.json({ ok: true });
  });
}
