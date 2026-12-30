import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const MCP_TOKEN_PREFIX = 'otv_mcp_';
export const MCP_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_MAX_PER_USER = 5;

export interface McpTokenIdentity {
  key: string;
  username: string;
  sub: string;
}

interface StoredMcpToken {
  id: string;
  token: string;
  key: string;
  username: string;
  sub: string;
  createdAt: number;
  expiresAt: number;
}

interface TokenDocument {
  version: 1;
  tokens: StoredMcpToken[];
}

/**
 * User-scoped OpenTV MCP tokens. Exchanged using an authenticated VOS session and
 * accepted only as OpenTV MCP Bearer credentials; disk file is 0600 and never logged.
 */
export class OpenTvMcpTokenStore {
  private readonly file: string;
  private readonly now: () => number;
  private readonly ttlMs: number;
  private readonly maxPerUser: number;
  private readonly byToken = new Map<string, StoredMcpToken>();
  private loadPromise?: Promise<void>;
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(options: { file: string; now?: () => number; ttlMs?: number; maxPerUser?: number }) {
    this.file = options.file;
    this.now = options.now ?? Date.now;
    this.ttlMs = options.ttlMs ?? MCP_TOKEN_TTL_MS;
    this.maxPerUser = options.maxPerUser ?? DEFAULT_MAX_PER_USER;
  }

  private ensureLoaded(): Promise<void> {
    if (!this.loadPromise) {
      this.loadPromise = (async () => {
        try {
          const raw = await readFile(this.file, 'utf8');
          const doc = JSON.parse(raw) as Partial<TokenDocument>;
          for (const item of Array.isArray(doc.tokens) ? doc.tokens : []) {
            if (item && typeof item.token === 'string' && typeof item.key === 'string') {
              this.byToken.set(item.token, item);
            }
          }
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
            console.warn('OpenTV MCP token store is unreadable; starting with an empty store');
          }
        }
      })();
    }
    return this.loadPromise;
  }

  private enqueueWrite<T>(run: () => Promise<T>): Promise<T> {
    const next = this.writeQueue.then(run, run);
    this.writeQueue = next.then(() => undefined, () => { console.warn('OpenTV MCP token persistence failed'); });
    return next;
  }

  private prune(): boolean {
    const now = this.now();
    let changed = false;
    for (const [token, record] of this.byToken) {
      if (record.expiresAt <= now) {
        this.byToken.delete(token);
        changed = true;
      }
    }
    return changed;
  }

  private makeRecord(identity: McpTokenIdentity): StoredMcpToken {
    const now = this.now();
    return {
      id: randomUUID(),
      token: `${MCP_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`,
      key: identity.key,
      username: identity.username,
      sub: identity.sub,
      createdAt: now,
      expiresAt: now + this.ttlMs,
    };
  }

  private async persist(): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true, mode: 0o700 });
    const document: TokenDocument = { version: 1, tokens: [...this.byToken.values()] };
    const temporary = `${this.file}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, JSON.stringify(document, null, 2), { encoding: 'utf8', mode: 0o600 });
      await rename(temporary, this.file);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => undefined);
      throw error;
    }
  }

  async resolve(token: string): Promise<(McpTokenIdentity & { token: string }) | undefined> {
    if (!token.startsWith(MCP_TOKEN_PREFIX)) return undefined;
    await this.ensureLoaded();
    const record = this.byToken.get(token);
    if (!record || record.expiresAt <= this.now()) return undefined;
    // token: '' prevents downstream VOS API calls from reusing an OpenTV-only token.
    return { key: record.key, username: record.username, sub: record.sub, token: '' };
  }

  async getOrIssue(identity: McpTokenIdentity): Promise<{ token: string; expiresAt: number }> {
    await this.ensureLoaded();
    return this.enqueueWrite(async () => {
      const changed = this.prune();
      const now = this.now();
      const existing = [...this.byToken.values()]
        .filter(record => record.key === identity.key && record.expiresAt - now > Math.min(60_000, this.ttlMs / 2))
        .sort((a, b) => b.createdAt - a.createdAt)[0];
      if (existing) {
        if (changed) await this.persist();
        return { token: existing.token, expiresAt: existing.expiresAt };
      }
      const userTokens = [...this.byToken.values()].filter(r => r.key === identity.key).sort((a, b) => a.createdAt - b.createdAt);
      while (userTokens.length >= this.maxPerUser) {
        const oldest = userTokens.shift()!;
        this.byToken.delete(oldest.token);
      }
      const record = this.makeRecord(identity);
      this.byToken.set(record.token, record);
      await this.persist();
      return { token: record.token, expiresAt: record.expiresAt };
    });
  }

  async expiresAtFor(token: string): Promise<number | undefined> {
    if (!token.startsWith(MCP_TOKEN_PREFIX)) return undefined;
    await this.ensureLoaded();
    const record = this.byToken.get(token);
    if (!record || record.expiresAt <= this.now()) return undefined;
    return record.expiresAt;
  }

  async rotateToken(token: string): Promise<{ token: string; expiresAt: number } | undefined> {
    if (!token.startsWith(MCP_TOKEN_PREFIX)) return undefined;
    await this.ensureLoaded();
    return this.enqueueWrite(async () => {
      const changed = this.prune();
      const existing = this.byToken.get(token);
      if (!existing || existing.expiresAt <= this.now()) {
        if (changed) await this.persist();
        return undefined;
      }
      this.byToken.delete(token);
      const record = this.makeRecord({ key: existing.key, username: existing.username, sub: existing.sub });
      this.byToken.set(record.token, record);
      await this.persist();
      return { token: record.token, expiresAt: record.expiresAt };
    });
  }

  async rotate(identity: McpTokenIdentity): Promise<{ token: string; expiresAt: number }> {
    await this.ensureLoaded();
    return this.enqueueWrite(async () => {
      this.prune();
      for (const [token, record] of this.byToken) {
        if (record.key === identity.key) this.byToken.delete(token);
      }
      // Cap active tokens per user across additional non-rotating mints as well.
      const userTokens = [...this.byToken.values()].filter(r => r.key === identity.key).sort((a, b) => a.createdAt - b.createdAt);
      while (userTokens.length >= this.maxPerUser) {
        const oldest = userTokens.shift()!;
        this.byToken.delete(oldest.token);
      }
      const record = this.makeRecord(identity);
      this.byToken.set(record.token, record);
      await this.persist();
      return { token: record.token, expiresAt: record.expiresAt };
    });
  }
}

export function vosMcpConfigJson(url: string, token: string): string {
  return JSON.stringify({
    mcpServers: {
      opentv: token ? { type: 'http', url, headers: { Authorization: `Bearer ${token}` } } : { type: 'http', url },
    },
  }, null, 2);
}

export function buildVosMcpClientEntries(
  agents: Array<{ appId: string; id: string; label: string; engine: string }>,
  endpoint: string,
  internalEndpoint: string,
  token: string,
) {
  const rows = agents.map(agent => {
    const configText = vosMcpConfigJson(endpoint, token);
    return {
      id: agent.appId,
      hostId: agent.id,
      name: `${agent.label} (${agent.engine})`,
      format: 'json' as const,
      pathHint: 'MCP settings (Streamable HTTP)',
      configText,
      httpConfigText: configText,
      internalHttpConfigText: vosMcpConfigJson(internalEndpoint, token),
      stdioConfigText: configText,
      supportsOneClickSetup: false,
    };
  });
  const genericText = vosMcpConfigJson(endpoint, token);
  rows.push({
    id: 'generic-mcp',
    hostId: 'mcp',
    name: 'Generic MCP (Streamable HTTP)',
    format: 'json' as const,
    pathHint: 'MCP settings (Streamable HTTP)',
    configText: genericText,
    httpConfigText: genericText,
    internalHttpConfigText: vosMcpConfigJson(internalEndpoint, token),
    stdioConfigText: genericText,
    supportsOneClickSetup: false,
  });
  return rows;
}
