import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { verifyTurnToken } from './local-auth.ts';
import { publicBasePath } from './public-base.ts';
import { vosOidcClientId, vosTokenUrl } from './vos-env.ts';
import path from 'node:path';
import type { MiddlewareHandler } from 'hono';
import type { UserDataScope } from './projects/store.ts';

const SERVICE_CLIENT_ID = 'com.ictrek.v-opentv';
const DEFAULT_CACHE_TTL_MS = 60_000;
const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_TOKEN_CACHE = 2048;
const identityContext = new AsyncLocalStorage<VosIdentity>();
const requestIdentities = new WeakMap<Request, VosIdentity>();

export type VosFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface VosAuthOptions {
  ownersFile: string;
  userinfoUrl: string;
  fetchImpl?: VosFetch;
  now?: () => number;
  cacheTtlMs?: number;
  timeoutMs?: number;
}

export interface VosIdentity {
  key: string;
  username: string;
  sub: string;
  token: string;
  agent?: string;
  clientVersion?: string;
}

export class VosAuthError extends Error {
  readonly status: 401 | 502;
  readonly code: 'auth_required' | 'auth_unavailable';

  constructor(status: 401 | 502, code: 'auth_required' | 'auth_unavailable', message: string) {
    super(message);
    this.name = 'VosAuthError';
    this.status = status;
    this.code = code;
  }
}

interface OwnerDocument {
  version: 1;
  owners: Record<string, string>;
}

interface StoredVosCredential {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

interface VosCredentialDocument {
  version: 1;
  users: Record<string, StoredVosCredential>;
}

function jwtExpiryMs(token: string): number | undefined {
  const encoded = token.split('.')[1];
  if (!encoded) return undefined;
  try {
    const claims = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as { exp?: unknown };
    return typeof claims.exp === 'number' && Number.isFinite(claims.exp) ? claims.exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

export interface VosCredentialStoreOptions {
  file: string;
  tokenUrl?: string;
  clientId?: string;
  fetchImpl?: VosFetch;
  now?: () => number;
  timeoutMs?: number;
}

/**
 * Server-side VOS credential cache bound to verified user keys.
 *
 * External agents authenticate OpenTV with an `otv_mcp_` token, which carries
 * no VOS bearer. Platform-backed providers (V-Scheduler) still need one, so
 * the browser syncs its VOS session here and this store refreshes it with the
 * user's refresh token when the access token expires.
 */
export class VosCredentialStore {
  private readonly file: string;
  private readonly tokenUrl: string;
  private readonly clientId: string;
  private readonly fetchImpl: VosFetch;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private readonly users = new Map<string, StoredVosCredential>();
  private readonly refreshing = new Map<string, Promise<string | undefined>>();
  private loadPromise?: Promise<void>;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(options: VosCredentialStoreOptions) {
    this.file = options.file;
    this.tokenUrl = options.tokenUrl ?? vosTokenUrl();
    this.clientId = options.clientId ?? vosOidcClientId();
    // fetch wrapper for the VOS token refresh; exempted in .oxlintrc.json.
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.now = options.now ?? Date.now;
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  private ensureLoaded(): Promise<void> {
    if (!this.loadPromise) {
      this.loadPromise = (async () => {
        try {
          const raw = await readFile(this.file, 'utf8');
          const doc = JSON.parse(raw) as Partial<VosCredentialDocument>;
          if (doc && doc.users && typeof doc.users === 'object' && !Array.isArray(doc.users)) {
            for (const [key, value] of Object.entries(doc.users)) {
              if (!value || typeof value !== 'object') continue;
              const record = value as Partial<StoredVosCredential>;
              if (typeof record.accessToken !== 'string' || !record.accessToken) continue;
              if (typeof record.expiresAt !== 'number' || !Number.isFinite(record.expiresAt)) continue;
              this.users.set(key, {
                accessToken: record.accessToken,
                ...(typeof record.refreshToken === 'string' && record.refreshToken ? { refreshToken: record.refreshToken } : {}),
                expiresAt: record.expiresAt,
              });
            }
          }
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
            console.warn('VOS credential store is unreadable; starting empty');
          }
        }
      })();
    }
    return this.loadPromise;
  }

  private enqueueWrite(run: () => Promise<void>): Promise<void> {
    const next = this.writeQueue.then(run, run);
    this.writeQueue = next.then(() => undefined, () => { console.warn('VOS credential store persistence failed'); });
    return next;
  }

  private async persist(): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true, mode: 0o700 });
    const document: VosCredentialDocument = { version: 1, users: Object.fromEntries(this.users) };
    const temporary = `${this.file}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, JSON.stringify(document, null, 2), { encoding: 'utf8', mode: 0o600 });
      await rename(temporary, this.file);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  async remember(key: string, input: { accessToken: string; refreshToken?: string; expiresAt?: number }): Promise<void> {
    if (!key || !input.accessToken) return;
    await this.ensureLoaded();
    const previous = this.users.get(key);
    const refreshToken = input.refreshToken ?? previous?.refreshToken;
    const expiresAt = input.expiresAt ?? jwtExpiryMs(input.accessToken) ?? this.now() + 3_600_000;
    if (previous && previous.accessToken === input.accessToken &&
        previous.refreshToken === refreshToken && previous.expiresAt === expiresAt) return;
    this.users.set(key, {
      accessToken: input.accessToken,
      ...(refreshToken ? { refreshToken } : {}),
      expiresAt,
    });
    await this.enqueueWrite(() => this.persist());
  }

  async accessTokenFor(key: string): Promise<string | undefined> {
    await this.ensureLoaded();
    const entry = this.users.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt - 60_000 > this.now()) return entry.accessToken;
    if (!entry.refreshToken) return undefined;
    return this.refresh(key, entry);
  }

  private refresh(key: string, entry: StoredVosCredential): Promise<string | undefined> {
    const pending = this.refreshing.get(key);
    if (pending) return pending;
    const run = this.performRefresh(key, entry).finally(() => {
      this.refreshing.delete(key);
    });
    this.refreshing.set(key, run);
    return run;
  }

  private async performRefresh(key: string, entry: StoredVosCredential): Promise<string | undefined> {
    const refreshToken = entry.refreshToken;
    if (!refreshToken) return undefined;
    let response: Response;
    try {
      response = await this.fetchImpl(this.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
          client_id: this.clientId,
        }).toString(),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      return undefined;
    }
    let payload: Record<string, unknown> = {};
    try {
      payload = await response.json() as Record<string, unknown>;
    } catch {
      payload = {};
    }
    if (!response.ok) {
      const error = typeof payload.error === 'string' ? payload.error : '';
      if (error === 'invalid_grant' || response.status === 400 || response.status === 401) {
        this.users.delete(key);
        await this.enqueueWrite(() => this.persist()).catch(() => {
          console.warn('VOS credential refresh cleanup failed to persist');
        });
      }
      return undefined;
    }
    const accessToken = typeof payload.access_token === 'string' ? payload.access_token.trim() : '';
    if (!accessToken) return undefined;
    const nextRefresh = typeof payload.refresh_token === 'string' && payload.refresh_token.trim()
      ? payload.refresh_token.trim() : refreshToken;
    const expiresIn = typeof payload.expires_in === 'number' && Number.isFinite(payload.expires_in) && payload.expires_in > 0
      ? payload.expires_in : undefined;
    const expiresAt = expiresIn ? this.now() + expiresIn * 1000 : jwtExpiryMs(accessToken) ?? this.now() + 3_600_000;
    this.users.set(key, { accessToken, refreshToken: nextRefresh, expiresAt });
    await this.enqueueWrite(() => this.persist());
    return accessToken;
  }
}

function sanitizeUsername(raw: string): string {
  return raw.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 64).replace(/^[._]+|[._]+$/g, '');
}

function bearerToken(header: string | null): string | undefined {
  if (!header) return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token || undefined;
}

function isProtectedPath(pathname: string): boolean {
  if (pathname === '/api' || pathname.startsWith('/api/')) return true;
  const base = publicBasePath();
  const apiPrefix = `${base}/api`;
  if (base && (pathname === apiPrefix || pathname.startsWith(`${apiPrefix}/`))) return true;
  const mcpPaths = base ? ['/mcp', `${base}/mcp`] : ['/mcp'];
  return mcpPaths.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function isPublicHealth(pathname: string, method: string): boolean {
  return (method === 'GET' || method === 'HEAD') &&
    (pathname === '/api/health' || pathname === '/api/opentv/health');
}

export class VosAuth {
  private readonly ownersFile: string;
  private readonly userinfoUrl: string;
  private readonly fetchImpl: VosFetch;
  private readonly now: () => number;
  private readonly cacheTtlMs: number;
  private readonly timeoutMs: number;
  private readonly owners = new Map<string, string>();
  private readonly tokens = new Map<string, { identity: VosIdentity; expiresAt: number }>();
  private readonly pending = new Map<string, Promise<VosIdentity>>();
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(options: VosAuthOptions) {
    this.ownersFile = options.ownersFile;
    this.userinfoUrl = options.userinfoUrl;
    // fetch wrapper for the VOS userinfo verifier; exempted in .oxlintrc.json.
    this.fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
    this.now = options.now ?? Date.now;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async load(): Promise<void> {
    let raw: string;
    try {
      raw = await readFile(this.ownersFile, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      console.warn('VOS project owner registry is unreadable; unowned projects stay hidden');
      return;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<OwnerDocument> | null;
      if (!parsed || typeof parsed !== 'object' || !parsed.owners || typeof parsed.owners !== 'object' || Array.isArray(parsed.owners)) {
        throw new Error('Invalid owner document');
      }
      for (const [projectId, ownerKey] of Object.entries(parsed.owners)) {
        if (typeof projectId === 'string' && projectId && typeof ownerKey === 'string' && ownerKey) {
          this.owners.set(projectId, ownerKey);
        }
      }
    } catch {
      this.owners.clear();
      console.warn('VOS project owner registry is corrupt; unowned projects stay hidden');
    }
  }

  async resolveToken(token: string): Promise<VosIdentity> {
    if (token.startsWith('otv_mcp_')) {
      const identity = await this.mcpTokenResolver?.(token);
      if (!identity) throw new VosAuthError(401, 'auth_required', 'Invalid or expired MCP token');
      return identity;
    }
    const cached = this.tokens.get(token);
    if (cached && cached.expiresAt > this.now()) return cached.identity;
    const pending = this.pending.get(token);
    if (pending) return pending;
    const request = this.verifyToken(token).then(identity => {
      if (this.tokens.size >= MAX_TOKEN_CACHE) {
        const now = this.now();
        for (const [key, entry] of this.tokens) {
          if (entry.expiresAt <= now) this.tokens.delete(key);
        }
        while (this.tokens.size >= MAX_TOKEN_CACHE) {
          const oldest = this.tokens.keys().next().value;
          if (typeof oldest !== 'string') break;
          this.tokens.delete(oldest);
        }
      }
      this.tokens.set(token, { identity, expiresAt: this.now() + this.cacheTtlMs });
      return identity;
    }).finally(() => {
      this.pending.delete(token);
    });
    this.pending.set(token, request);
    return request;
  }

  private async verifyToken(token: string): Promise<VosIdentity> {
    let response: Response;
    try {
      response = await this.fetchImpl(this.userinfoUrl, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new VosAuthError(502, 'auth_unavailable', 'VOS userinfo unreachable');
    }
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => {});
      throw new VosAuthError(401, 'auth_required', 'Invalid VOS token');
    }
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new VosAuthError(401, 'auth_required', 'Invalid VOS token');
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new VosAuthError(401, 'auth_required', 'Invalid VOS token');
    }
    const record = payload as Record<string, unknown>;
    if (typeof record.code === 'number' && record.code !== 0) {
      throw new VosAuthError(401, 'auth_required', 'Invalid VOS token');
    }
    const claims = record.data && typeof record.data === 'object' && !Array.isArray(record.data)
      ? record.data as Record<string, unknown>
      : record;
    const sub = typeof claims.sub === 'string' ? claims.sub.trim() : '';
    const preferred = typeof claims.preferred_username === 'string' ? claims.preferred_username.trim() : '';
    if (!sub && !preferred) throw new VosAuthError(401, 'auth_required', 'VOS identity missing');
    // Service tokens use the app client id for both sub and username.
    if ((sub && preferred && sub === preferred) || sub === SERVICE_CLIENT_ID || preferred === SERVICE_CLIENT_ID) {
      throw new VosAuthError(401, 'auth_required', 'Not a VOS user token');
    }
    const username = sanitizeUsername(preferred || sub);
    if (!username) throw new VosAuthError(401, 'auth_required', 'VOS username unavailable');
    return { key: sub || username, username, sub, token };
  }

  middleware(): MiddlewareHandler {
    return async (c, next) => {
      const pathname = c.req.path;
      if (!isProtectedPath(pathname) || c.req.method === 'OPTIONS' || isPublicHealth(pathname, c.req.method)
        || (pathname === '/mcp' && verifyTurnToken(c.req.raw))) {
        return next();
      }
      const headerToken = bearerToken(c.req.raw.headers.get('authorization'));
      let token = headerToken;
      if (!token && (c.req.method === 'GET' || c.req.method === 'HEAD')) {
        const query = new URL(c.req.url).searchParams;
        token = query.get('token')?.trim() || query.get('access_token')?.trim() || undefined;
      }
      if (!token) {
        return c.json({ error: 'Authentication required', code: 'auth_required' }, 401, { 'Cache-Control': 'no-store' });
      }
      let identity: VosIdentity;
      try {
        identity = await this.resolveToken(token);
      } catch (error) {
        if (error instanceof VosAuthError) {
          return c.json({ error: error.message, code: error.code }, error.status, { 'Cache-Control': 'no-store' });
        }
        throw error;
      }
      requestIdentities.set(c.req.raw, identity);
      if (!token.startsWith('otv_mcp_') && this.onVosToken) {
        const refreshToken = c.req.raw.headers.get('x-vos-refresh-token')?.trim() || undefined;
        try {
          await this.onVosToken(identity, refreshToken);
        } catch {
          console.warn('VOS credential sync failed');
        }
      }
      return identityContext.run(identity, () => next());
    };
  }

  identityFor(request: Request): VosIdentity | undefined {
    return requestIdentities.get(request);
  }

  tokenForRequest(request: Request): string | undefined {
    return requestIdentities.get(request)?.token;
  }

  currentIdentity(): VosIdentity | undefined {
    return identityContext.getStore();
  }

  currentOwnerKey(): string | undefined {
    return identityContext.getStore()?.key;
  }

  mcpTokenResolver?: (token: string) => Promise<VosIdentity | undefined>;

  onVosToken?: (identity: VosIdentity, refreshToken?: string) => void | Promise<void>;

  currentToken(): string | undefined {
    return identityContext.getStore()?.token;
  }

  canAccessProject(request: Request, projectId: string): boolean {
    const identity = requestIdentities.get(request);
    return !!identity && this.owners.get(projectId) === identity.key;
  }

  getUserDataScope(request: Request): UserDataScope | undefined {
    const identity = requestIdentities.get(request);
    return identity ? { accountId: identity.key, workspaceId: 'vos' } : undefined;
  }

  ownerOf(projectId: string): string | undefined {
    return this.owners.get(projectId);
  }

  async recordOwner(projectId: string, ownerKey: string): Promise<void> {
    if (!projectId || !ownerKey) throw new Error('Invalid project owner');
    const previous = this.owners.get(projectId);
    this.owners.set(projectId, ownerKey);
    try {
      await this.enqueuePersist();
    } catch (error) {
      if (previous === undefined) this.owners.delete(projectId);
      else this.owners.set(projectId, previous);
      throw error;
    }
  }

  async removeOwner(projectId: string): Promise<void> {
    const previous = this.owners.get(projectId);
    if (previous === undefined) return;
    this.owners.delete(projectId);
    try {
      await this.enqueuePersist();
    } catch (error) {
      this.owners.set(projectId, previous);
      throw error;
    }
  }

  private enqueuePersist(): Promise<void> {
    const run = this.writeQueue.then(() => this.persist());
    this.writeQueue = run.then(() => undefined, (error) => { console.warn('VOS owner registry write failed', error instanceof Error ? error.message : 'unknown error'); });
    return run;
  }

  private async persist(): Promise<void> {
    const document: OwnerDocument = {
      version: 1,
      owners: Object.fromEntries(this.owners),
    };
    const directory = path.dirname(this.ownersFile);
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const temporary = `${this.ownersFile}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, JSON.stringify(document, null, 2), { encoding: 'utf8', mode: 0o600 });
      await rename(temporary, this.ownersFile);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => {});
      throw error;
    }
  }
}

export function createVosAuth(options: VosAuthOptions): VosAuth {
  return new VosAuth(options);
}

export function currentVosIdentity(): VosIdentity | undefined {
  return identityContext.getStore();
}

export function currentVosToken(): string | undefined {
  return identityContext.getStore()?.token;
}

export function tokenForVosRequest(request: Request): string | undefined {
  return requestIdentities.get(request)?.token ?? currentVosToken();
}

export function runWithVosRequestIdentity<T>(request: Request, run: () => T): T {
  const identity = requestIdentities.get(request);
  return identity ? identityContext.run(identity, run) : run();
}

export function currentVosUserDataKey(): string | undefined {
  const identity = identityContext.getStore();
  if (!identity) return undefined;
  return createHash('sha256').update(JSON.stringify([identity.key, 'vos'])).digest('hex');
}

// Places user-owned configuration beside the base file inside a per-account
// directory while preserving the standalone path outside VOS requests.
export function vosScopedPath(basePath: string): string {
  const key = currentVosUserDataKey();
  if (!key) return basePath;
  return path.join(path.dirname(basePath), '.users', key, path.basename(basePath));
}
