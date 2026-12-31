import { createHash } from 'node:crypto';
import type { Hono } from 'hono';
import { sessions, isSessionLive } from './http-sessions.ts';
import { normalizeMcpAgentId, type OpenTvMcpTokenStore } from './mcp-tokens.ts';
import type { VosAuth } from '../vos-auth.ts';

const CONNECTION_TTL_MS = 24 * 60 * 60_000;
const ACTIVE_WINDOW_MS = 5 * 60_000;
const MAX_CONNECTIONS = 50;

export interface McpConnectionSnapshot {
  id: string;
  clientApp: string;
  agent?: string;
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
  agent?: string;
  clientApp?: string;
  clientName?: string;
  clientVersion?: string;
  sessionIds: Set<string>;
  firstSeenAt: number;
  lastSeenAt: number;
  requests: number;
  toolCalls: number;
  lastTool?: string;
}

export interface McpConnectionOwner {
  key?: string;
  username?: string;
  agent?: string;
  clientVersion?: string;
}

interface ParsedMessage {
  method?: unknown;
  params?: {
    clientInfo?: { name?: unknown; version?: unknown };
    name?: unknown;
  };
}

/**
 * Tracks which external clients connected to the MCP endpoint.
 *
 * Records are keyed by credential identity so one client never splits into
 * duplicate rows: `otv_mcp_` tokens are issued per (user, agent) and identify
 * the agent even before MCP `initialize`, while other credentials fall back to
 * the initialized clientApp. Sessions and sessionless requests of the same
 * credential merge into a single record.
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
        // fail-open: malformed JSON is rejected by the MCP handler; nothing to record.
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
    const method = req.method;
    if (method === 'OPTIONS' || response.status >= 400) return response;

    const requestSession = req.headers.get('mcp-session-id')?.trim() ?? '';
    const responseSession = response.headers.get('mcp-session-id')?.trim() ?? '';
    const sessionId = responseSession || requestSession;
    if (method === 'DELETE') {
      if (sessionId) this.detachSession(sessionId);
      return response;
    }

    const bearer = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1]?.trim() ?? '';
    const fingerprint = bearer ? createHash('sha256').update(bearer).digest('hex').slice(0, 16) : '';
    const via: StoredConnection['via'] = bearer.startsWith('otv_mcp_') ? 'mcp-token' : bearer ? 'vos-token' : 'local';
    const session = sessionId ? sessions.get(sessionId) : undefined;
    const now = this.now();

    const tokenAgent = via === 'mcp-token' ? owner?.agent : undefined;
    const sessionApp = session?.clientApp && session.clientApp !== 'none' ? session.clientApp : undefined;
    const parsedApp = clientName ? normalizeMcpAgentId(clientName) : undefined;
    const clientApp = tokenAgent ?? sessionApp ?? parsedApp;
    const id = via === 'mcp-token' && fingerprint
      ? `token:${fingerprint}`
      : `client:${owner?.key ?? 'local'}:${sessionApp ?? parsedApp ?? 'unknown'}`;

    const existing = this.records.get(id);
    const sessionIds = existing?.sessionIds ?? new Set<string>();
    if (sessionId) sessionIds.add(sessionId);
    const record: StoredConnection = {
      id,
      ownerKey: owner?.key ?? existing?.ownerKey,
      username: owner?.username ?? existing?.username,
      via,
      agent: tokenAgent ?? existing?.agent,
      clientApp: clientApp ?? existing?.clientApp ?? 'unknown',
      clientName: clientName ?? existing?.clientName,
      clientVersion: clientVersion ?? existing?.clientVersion ?? (tokenAgent ? owner?.clientVersion : undefined),
      sessionIds,
      firstSeenAt: existing?.firstSeenAt ?? now,
      lastSeenAt: now,
      requests: (existing?.requests ?? 0) + (method === 'POST' ? 1 : 0),
      toolCalls: (existing?.toolCalls ?? 0) + tools.length,
      lastTool: tools.length ? tools[tools.length - 1] : existing?.lastTool,
    };
    this.records.set(id, record);
    this.prune(now);
    return response;
  }

  private detachSession(sessionId: string): void {
    for (const record of this.records.values()) record.sessionIds.delete(sessionId);
  }

  private prune(now: number): void {
    for (const [id, record] of this.records) {
      for (const sessionId of record.sessionIds) {
        if (!isSessionLive(sessionId, now)) record.sessionIds.delete(sessionId);
      }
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
        clientApp: record.clientApp ?? 'unknown',
        ...(record.agent ? { agent: record.agent } : {}),
        ...(record.clientName ? { clientName: record.clientName } : {}),
        ...(record.clientVersion ? { clientVersion: record.clientVersion } : {}),
        ...(record.username ? { username: record.username } : {}),
        via: record.via,
        firstSeenAt: record.firstSeenAt,
        lastSeenAt: record.lastSeenAt,
        requests: record.requests,
        toolCalls: record.toolCalls,
        ...(record.lastTool ? { lastTool: record.lastTool } : {}),
        active: record.sessionIds.size > 0 || now - record.lastSeenAt <= ACTIVE_WINDOW_MS,
      }));
  }

  private abortSession(sessionId: string): boolean {
    const session = sessions.get(sessionId);
    if (!session) return false;
    for (const pending of session.pending.values()) pending.abort();
    sessions.delete(sessionId);
    return true;
  }

  disconnect(id: string, ownerKey?: string): boolean {
    const record = this.records.get(id);
    if (record) {
      if (ownerKey !== undefined && record.ownerKey !== ownerKey) return false;
      for (const sessionId of record.sessionIds) this.abortSession(sessionId);
      this.records.delete(id);
      return true;
    }
    // Legacy disconnect by a raw session id: resolve the owning record first.
    const session = sessions.get(id);
    if (!session) return false;
    const ownerRecord = [...this.records.values()].find(item => item.sessionIds.has(id));
    if (ownerRecord && ownerKey !== undefined && ownerRecord.ownerKey !== ownerKey) return false;
    if (!ownerRecord && ownerKey !== undefined) return false;
    this.abortSession(id);
    ownerRecord?.sessionIds.delete(id);
    return true;
  }
}

export function registerMcpAccessRoutes(api: Hono, deps: {
  vosMode: boolean;
  vosAuth?: VosAuth;
  mcpTokens: OpenTvMcpTokenStore;
  connections: McpConnectionRegistry;
  mcpEndpointFor?: (request: Request) => string;
}): void {
  const { vosMode, vosAuth, mcpTokens, connections, mcpEndpointFor } = deps;

  api.post('/mcp/agents/token', async (c) => {
    if (!vosMode || !vosAuth) return c.json({ error: 'Agent token issuance requires VOS mode' }, 400);
    const identity = vosAuth.identityFor(c.req.raw);
    if (!identity?.key) return c.json({ error: 'Authentication required' }, 401, { 'Cache-Control': 'no-store' });
    let rawBody: unknown = {};
    try {
      rawBody = await c.req.json();
    } catch {
      // fail-open: malformed JSON is treated as an empty body and rejected below.
    }
    const body = rawBody && typeof rawBody === 'object' ? rawBody as { agent?: unknown; version?: unknown } : {};
    const agent = normalizeMcpAgentId(body.agent);
    if (!agent) return c.json({ error: 'agent is required' }, 400);
    if (identity.agent && identity.agent !== agent) {
      return c.json({ error: `This MCP token is bound to agent "${identity.agent}"` }, 403, { 'Cache-Control': 'no-store' });
    }
    const version = typeof body.version === 'string' && body.version.trim() ? body.version.trim().slice(0, 60) : undefined;
    const issued = await mcpTokens.issueForAgent(identity, agent, version);
    c.header('Cache-Control', 'no-store');
    return c.json({
      agent,
      token: issued.token,
      expiresAt: new Date(issued.expiresAt).toISOString(),
      ...(mcpEndpointFor ? { endpoint: mcpEndpointFor(c.req.raw) } : {}),
    });
  });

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
