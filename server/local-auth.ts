import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import { standaloneApiPrefix } from '../shared/api-prefix.ts';

export function listenerOrigin(host: string, port: number) {
  const address = host.includes(':') && !host.startsWith('[') ? '[' + host + ']' : host;
  return 'http://' + address + ':' + port;
}

export const sessionToken = () => randomBytes(32).toString('base64url');

export function matchesToken(value: string | null, token: string) {
  if (!value || value.length !== token.length) return false;
  const bytes = Buffer.from(value);
  return bytes.length === token.length && timingSafeEqual(bytes, Buffer.from(token));
}

export function apiSession(token: string): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.path === standaloneApiPrefix + '/health' && ['GET', 'HEAD'].includes(c.req.method)) return next();
    if (!matchesToken(c.req.raw.headers.get('X-OpenTV-Token'), token)) {
      return c.json({ error: 'Authentication required' }, 401, { 'Cache-Control': 'no-store' });
    }
    return next();
  };
}

export function mcpSession(token: string): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.method === 'OPTIONS') return next();
    if (!matchesToken(c.req.raw.headers.get('Authorization'), 'Bearer ' + (turns.get(turnKeyOf(c.req.url)) ?? token))) {
      return c.json({ error: 'Authentication required' }, 401, {
        'WWW-Authenticate': 'Bearer', 'Cache-Control': 'no-store',
      });
    }
    return next();
  };
}

// External CLIs never need the unrestricted server bearer. The turn guard
// still enforces project, revision, permissions and cancellation on every tool.
const turns = new Map<string, string>();

function turnKeyOf(url: string): string {
  try {
    return new URL(url).searchParams.get('turn') || url;
  } catch {
    return url;
  }
}

export function registerTurn(url: string) {
  const key = turnKeyOf(url);
  const token = sessionToken();
  turns.set(key, token);
  return () => {
    if (turns.get(key) === token) turns.delete(key);
  };
}

export function turnToken(url?: string): string | undefined {
  return url ? turns.get(turnKeyOf(url)) : undefined;
}

export function verifyTurnToken(req: Request): boolean {
  const token = turnToken(req.url);
  return Boolean(token) && matchesToken(req.headers.get('authorization'), 'Bearer ' + token);
}

export function turnMcpAuthorization(
  req: Request,
  getTurn: (key: string) => { binding: { projectId: string } } | undefined,
): { turnTokenAuthenticated: boolean; canAccessProject?: (id: string) => boolean } {
  if (!verifyTurnToken(req)) return { turnTokenAuthenticated: false };
  const turn = getTurn(turnKeyOf(req.url));
  if (!turn) return { turnTokenAuthenticated: false };
  return { turnTokenAuthenticated: true, canAccessProject: id => id === turn.binding.projectId };
}

export function turnEnvironment(url?: string): Record<string, string> {
  const token = turnToken(url);
  return token ? { OPENTV_MCP_TOKEN: token } : {};
}

export function turnHeaders(url?: string, expandEnv = false) {
  const token = turnToken(url);
  return token ? { headers: { Authorization: 'Bearer ' + (expandEnv ? '${OPENTV_MCP_TOKEN}' : token) } } : {};
}

export function codexBearer(url?: string) {
  return url && turnToken(url) ? ['-c', 'mcp_servers.opentv_session.bearer_token_env_var="OPENTV_MCP_TOKEN"'] : [];
}
