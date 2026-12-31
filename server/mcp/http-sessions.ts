import { randomUUID } from 'node:crypto';
import type { McpSessionState } from './tools.ts';

const SESSION_TTL_MS = 30 * 60_000;
const MAX_SESSIONS = 128;

export interface HttpSessionRecord {
  id: string;
  lastActiveAt: number;
  turnKey?: string;
  clientApp?: string;
  pending: Map<string | number, AbortController>;
  state: McpSessionState;
}

export const sessions = new Map<string, HttpSessionRecord>();
export const fallbackState: McpSessionState = {};

export function pruneSessions(now: number = Date.now()): void {
  for (const [id, session] of sessions) {
    if (now - session.lastActiveAt > SESSION_TTL_MS && session.pending.size === 0) {
      sessions.delete(id);
    }
  }
}

export function isSessionLive(id: string, now: number = Date.now()): boolean {
  const session = sessions.get(id);
  if (!session) return false;
  if (now - session.lastActiveAt <= SESSION_TTL_MS) return true;
  if (session.pending.size === 0) sessions.delete(id);
  return false;
}

export function createSession(): HttpSessionRecord {
  pruneSessions();
  if (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (oldestKey) sessions.delete(oldestKey);
  }
  const session: HttpSessionRecord = {
    id: randomUUID(),
    pending: new Map(),
    lastActiveAt: Date.now(),
    state: {},
  };
  sessions.set(session.id, session);
  return session;
}
