import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { createServer } from './fixtures/server.ts';
import { OpenTvMcpTokenStore } from '../server/mcp/mcp-tokens.ts';
import { VosCredentialStore } from '../server/vos-auth.ts';

const USERINFO_URL = 'http://vos.test/v1000/oauth2/userinfo';
const TOKEN_URL = 'http://vos.test/v1000/oauth2/token';

test('OpenTvMcpTokenStore is idempotent on read, survives restart, and rotation revokes immediately', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'otv-mcp-tokens-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'tokens.json');
  let now = 1_000_000;
  const store = new OpenTvMcpTokenStore({ file, now: () => now, ttlMs: 100_000 });
  const identity = { key: 'sub-a', username: 'alice', sub: 'sub-a' };

  const first = await store.getOrIssue(identity);
  const second = await store.getOrIssue(identity);
  assert.equal(first.token, second.token, 'repeated config reads reuse the active token');
  assert.ok(first.token.startsWith('otv_mcp_'));
  assert.equal((await stat(file)).mode & 0o777, 0o600, 'token file is private to owner');

  const reloaded = new OpenTvMcpTokenStore({ file, now: () => now, ttlMs: 100_000 });
  assert.ok(await reloaded.resolve(first.token), 'token survives OpenTV restart');

  const rotated = await reloaded.rotate(identity);
  assert.notEqual(rotated.token, first.token);
  assert.equal(await reloaded.resolve(first.token), undefined, 'old token rejected immediately after rotation');
  const identityFromToken = await reloaded.resolve(rotated.token);
  assert.deepEqual(identityFromToken, { key: 'sub-a', username: 'alice', sub: 'sub-a', token: '' });

  now += 101_000;
  assert.equal(await reloaded.resolve(rotated.token), undefined, 'expired token rejected');
  const renewed = await reloaded.getOrIssue(identity);
  assert.notEqual(renewed.token, rotated.token);
});

async function fixture(t: TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'opentv-vos-mcp-tokens-'));
  const users = new Map([
    ['vos-alice', { sub: 'sub-alice', preferred_username: 'alice' }],
    ['vos-alice-refreshed', { sub: 'sub-alice', preferred_username: 'alice' }],
    ['vos-bob', { sub: 'sub-bob', preferred_username: 'bob' }],
    ['vos-bob-refreshed', { sub: 'sub-bob', preferred_username: 'bob' }],
  ]);
  const server = await createServer({
    projectsDir: path.join(root, 'projects'),
    configPath: path.join(root, 'config.json'),
    templatesPath: path.join(root, 'templates.json'),
    enableWatcher: false,
    writeRuntimeState: false,
    vosMode: true,
    vosAuth: {
      userinfoUrl: USERINFO_URL,
      fetch: (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url === TOKEN_URL) {
          const body = new URLSearchParams(String(init?.body ?? ''));
          assert.equal(body.get('grant_type'), 'refresh_token');
          assert.equal(body.get('client_id'), 'com.ictrek.v-opentv');
          const refresh = body.get('refresh_token');
          const user = refresh === 'refresh-alice' ? 'alice' : refresh === 'refresh-bob' ? 'bob' : undefined;
          if (!user) return Response.json({ error: 'invalid_grant' }, { status: 400 });
          return Response.json({ access_token: `vos-${user}-refreshed`, refresh_token: `refresh-${user}-next`, expires_in: 3600 });
        }
        assert.equal(url, USERINFO_URL);
        const token = (new Headers(init?.headers).get('authorization') ?? '').replace(/^Bearer\s+/i, '');
        const claims = users.get(token);
        return claims ? Response.json({ code: 0, data: claims }) : Response.json({ code: 10001 }, { status: 401 });
      }) as typeof fetch,
    },
  });
  t.after(async () => {
    await server.close();
    await rm(root, { recursive: true, force: true });
  });
  const call = (url: string, token?: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (init.body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
    return server.app.request('http://127.0.0.1' + url, { ...init, headers });
  };
  const callFromProxy = (url: string, token: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (init.body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
    return server.app.request('http://v-opentv:41730' + url, { ...init, headers }, {
      incoming: { socket: { remoteAddress: '172.18.0.5', localPort: 41730 } },
    });
  };
  return { call, callFromProxy, root };
}

const rpc = (method: string, id: number, params: Record<string, unknown> = {}) =>
  JSON.stringify({ jsonrpc: '2.0', id, method, params });

async function listToolsOverMcp(call: (url: string, token?: string, init?: RequestInit) => Response | Promise<Response>, token: string) {
  const res = await call('/mcp', token, { method: 'POST', body: rpc('tools/list', 1) });
  if (res.status !== 200) return { status: res.status, tools: [] as string[] };
  const body = await res.json() as { result?: { tools?: Array<{ name: string }> }; error?: unknown };
  return { status: res.status, tools: (body.result?.tools ?? []).map(t => t.name) };
}

test('VOS token exchanges for OpenTV MCP config and token; rotation invalidates old tokens without touching other users', async t => {
  const { call } = await fixture(t);
  assert.equal((await call('/mcp', undefined, { method: 'POST', body: rpc('tools/list', 1) })).status, 401);
  assert.equal((await call('/mcp', 'vos-alice', { method: 'POST', body: rpc('initialize', 1, { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'direct-vos-token', version: '1' } }) })).status, 200);

  const cfgRes = await call('/api/mcp/config', 'vos-alice');
  assert.equal(cfgRes.status, 200);
  assert.match(cfgRes.headers.get('cache-control') ?? '', /no-store/);
  const cfg = await cfgRes.json() as {
    endpoint: string; internalEndpoint?: string; tokenExpiresAt?: string;
    clients: Array<{ id: string; name: string; pathHint?: string; httpConfigText: string; configText: string }>;
  };
  assert.ok(cfg.tokenExpiresAt, 'config exposes real token expiry');
  assert.ok(cfg.internalEndpoint?.startsWith('http://172.17.0.1:1182'), 'internal plain-HTTP gateway endpoint offered for VOS agents');
  assert.equal(cfg.clients.length, 1, 'VOS mode exposes one universal MCP client entry');
  const generic = cfg.clients.find(c => c.id === 'generic-mcp')!;
  assert.ok(generic, 'generic MCP client entry is present');
  assert.ok(!generic.pathHint?.includes('MCPHub'), 'no MCPHub dependency in config path hint');

  const parsed = JSON.parse(generic.httpConfigText) as { mcpServers: { opentv: { url: string; headers?: { Authorization?: string } } } };
  assert.equal(parsed.mcpServers.opentv.url, cfg.internalEndpoint, 'desktop config prefers the internal gateway endpoint');
  const authHeader = parsed.mcpServers.opentv.headers?.Authorization ?? '';
  assert.match(authHeader, /^Bearer otv_mcp_/);
  assert.equal(generic.configText, generic.httpConfigText);

  const mcpToken = authHeader.slice('Bearer '.length);
  const viaMcpToken = await listToolsOverMcp(call, mcpToken);
  assert.equal(viaMcpToken.status, 200);
  assert.ok(viaMcpToken.tools.length >= 40, `expected full tool catalog via MCP token, got ${viaMcpToken.tools.length}`);
  assert.ok(viaMcpToken.tools.some(n => n.startsWith('opentv_')));

  const initRes = await call('/mcp', mcpToken, { method: 'POST', body: rpc('initialize', 1, { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'codex-mcp-client', version: '1' } }) });
  assert.equal(initRes.status, 200);
  const initBody = await initRes.json() as { result?: { instructions?: string } };
  assert.match(initBody.result?.instructions ?? '', /expires at \d{4}-\d{2}-\d{2}T/, 'instructions include the token expiry');
  assert.match(initBody.result?.instructions ?? '', /\/api\/mcp\/token\/rotate/, 'instructions include the rotation endpoint');

  assert.equal((await call('/api/mcp/config', mcpToken)).status, 200);

  // Bob's token is separate from Alice's and cannot be rotated by Alice.
  const bobCfg = await (await call('/api/mcp/config', 'vos-bob')).json() as typeof cfg;
  const bobToken = JSON.parse(bobCfg.clients[0].httpConfigText).mcpServers.opentv.headers.Authorization.slice('Bearer '.length) as string;
  assert.notEqual(bobToken, mcpToken);

  // Rotate Alice's token: old one immediately rejected, new one works, Bob unaffected.
  const rot = await call('/api/mcp/token/rotate', 'vos-alice', { method: 'POST', body: '{}' });
  assert.equal(rot.status, 200);
  assert.equal((await listToolsOverMcp(call, mcpToken)).status, 401, 'old MCP token rejected immediately after rotation');
  assert.equal((await listToolsOverMcp(call, bobToken)).status, 200, 'other user token unaffected by rotation');

  const cfgAfter = await (await call('/api/mcp/config', 'vos-alice')).json() as typeof cfg;
  const newMcpToken = JSON.parse(cfgAfter.clients[0].httpConfigText).mcpServers.opentv.headers.Authorization.slice('Bearer '.length) as string;
  assert.notEqual(newMcpToken, mcpToken);
  assert.equal((await listToolsOverMcp(call, newMcpToken)).status, 200);
});

test('VOS mode accepts /mcp requests forwarded by the VOS gateway (non-loopback peer)', async t => {
  const { call, callFromProxy } = await fixture(t);
  const cfg = await (await call('/api/mcp/config', 'vos-alice')).json() as {
    clients: Array<{ httpConfigText: string }>;
  };
  const token = JSON.parse(cfg.clients[0].httpConfigText).mcpServers.opentv.headers.Authorization.slice('Bearer '.length) as string;
  const res = await callFromProxy('/mcp', token, { method: 'POST', body: rpc('initialize', 1, { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'codex-mcp-client', version: '1' } }) });
  assert.equal(res.status, 200, 'gateway-forwarded MCP requests are allowed in VOS mode');
  const body = await res.json() as { result?: { serverInfo?: { name?: string } } };
  assert.equal(body.result?.serverInfo?.name, 'opentv');
});

test('VosCredentialStore refreshes expired VOS access tokens and keeps the file private', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'otv-vos-credentials-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'credentials.json');
  let now = 1_000_000;
  let refreshCalls = 0;
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    assert.equal(String(input), TOKEN_URL);
    const body = new URLSearchParams(String(init?.body ?? ''));
    assert.equal(body.get('grant_type'), 'refresh_token');
    assert.equal(body.get('client_id'), 'com.ictrek.v-opentv');
    if (body.get('refresh_token') === 'refresh-dead') return Response.json({ error: 'invalid_grant' }, { status: 400 });
    assert.equal(body.get('refresh_token'), 'refresh-1');
    refreshCalls += 1;
    return Response.json({ access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3600 });
  }) as typeof fetch;
  const store = new VosCredentialStore({ file, tokenUrl: TOKEN_URL, fetchImpl, now: () => now });
  await store.remember('sub-a', { accessToken: 'access-1', refreshToken: 'refresh-1', expiresAt: now + 1_000 });
  assert.equal((await stat(file)).mode & 0o777, 0o600, 'credential file is private to owner');
  assert.equal(await store.accessTokenFor('sub-a'), 'access-2');
  assert.equal(refreshCalls, 1);
  assert.equal(await store.accessTokenFor('sub-a'), 'access-2', 'fresh token is reused');

  const reloaded = new VosCredentialStore({ file, tokenUrl: TOKEN_URL, fetchImpl, now: () => now });
  assert.equal(await reloaded.accessTokenFor('sub-a'), 'access-2', 'rotated token survives restart');

  await store.remember('sub-dead', { accessToken: 'dead-access', refreshToken: 'refresh-dead', expiresAt: now + 1_000 });
  assert.equal(await store.accessTokenFor('sub-dead'), undefined, 'invalid_grant drops the dead credential');
});

test('MCP-token requests recover the user VOS credential so V-Scheduler stays available', async t => {
  const { call } = await fixture(t);
  const cfgRes = await call('/api/mcp/config', 'vos-alice', { headers: { 'X-VOS-Refresh-Token': 'refresh-alice' } });
  assert.equal(cfgRes.status, 200);
  const cfg = await cfgRes.json() as { clients: Array<{ httpConfigText: string }> };
  const mcpToken = JSON.parse(cfg.clients[0].httpConfigText).mcpServers.opentv.headers.Authorization.slice('Bearer '.length) as string;
  const providersRes = await call('/api/providers', mcpToken);
  assert.equal(providersRes.status, 200);
  const body = await providersRes.json() as { providers: Array<{ id: string; enabled: boolean; hasApiKey?: boolean }> };
  const scheduler = body.providers.find(p => p.id === 'v-scheduler');
  assert.ok(scheduler, 'V-Scheduler provider is injected for otv_mcp_ token requests');
  assert.equal(scheduler.enabled, true);
  assert.equal(scheduler.hasApiKey, true);
});

test('an agent can rotate its own MCP token using that token as the Bearer credential', async t => {
  const { call } = await fixture(t);
  const cfg = await (await call('/api/mcp/config', 'vos-alice')).json() as {
    clients: Array<{ httpConfigText: string }>;
  };
  const oldToken = JSON.parse(cfg.clients[0].httpConfigText).mcpServers.opentv.headers.Authorization.slice('Bearer '.length) as string;
  const bobCfg = await (await call('/api/mcp/config', 'vos-bob')).json() as typeof cfg;
  const bobToken = JSON.parse(bobCfg.clients[0].httpConfigText).mcpServers.opentv.headers.Authorization.slice('Bearer '.length) as string;

  const rotated = await call('/api/mcp/token/rotate', oldToken, { method: 'POST', body: '{}' });
  assert.equal(rotated.status, 200);
  const body = await rotated.json() as { ok?: boolean; token?: string; tokenExpiresAt?: string };
  assert.equal(body.ok, true);
  assert.ok(body.token?.startsWith('otv_mcp_'), 'self-rotation returns the replacement token');
  assert.notEqual(body.token, oldToken);
  assert.ok(body.tokenExpiresAt, 'self-rotation returns the new expiry');
  assert.equal((await listToolsOverMcp(call, oldToken)).status, 401, 'old token rejected immediately after self-rotation');
  assert.equal((await listToolsOverMcp(call, body.token!)).status, 200, 'replacement token works');
  assert.equal((await listToolsOverMcp(call, bobToken)).status, 200, 'other users remain unaffected');
});

test('MCP connections record client identity per user and support disconnect', async t => {
  const { call } = await fixture(t);
  const cfg = await (await call('/api/mcp/config', 'vos-alice')).json() as {
    clients: Array<{ httpConfigText: string }>;
  };
  const token = JSON.parse(cfg.clients[0].httpConfigText).mcpServers.opentv.headers.Authorization.slice('Bearer '.length) as string;
  const init = await call('/mcp', token, {
    method: 'POST',
    headers: { accept: 'application/json, text/event-stream' },
    body: rpc('initialize', 1, { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'ViviHarness', version: '1.2.3' } }),
  });
  assert.equal(init.status, 200);
  const sessionId = init.headers.get('mcp-session-id');
  assert.ok(sessionId, 'initialize returns an MCP session id');

  const toolRes = await call('/mcp', token, {
    method: 'POST',
    headers: { accept: 'application/json, text/event-stream', 'mcp-session-id': sessionId! },
    body: rpc('tools/call', 2, { name: 'opentv_list_projects', arguments: {} }),
  });
  assert.equal(toolRes.status, 200);

  const aliceCfg = await (await call('/api/mcp/config', 'vos-alice')).json() as {
    connections?: Array<{ id: string; clientApp: string; agent?: string; clientName?: string; clientVersion?: string; username?: string; via: string; requests: number; toolCalls: number; lastTool?: string; active: boolean }>;
  };
  const connection = aliceCfg.connections?.find(c => c.clientName === 'ViviHarness');
  assert.ok(connection, 'connection is listed for the owning user');
  assert.notEqual(connection.id, sessionId, 'connection is keyed by credential, not session');
  assert.equal(connection.clientVersion, '1.2.3');
  assert.equal(connection.username, 'alice');
  assert.equal(connection.via, 'mcp-token');
  assert.ok(connection.requests >= 1);
  assert.equal(connection.toolCalls, 1);
  assert.equal(connection.lastTool, 'opentv_list_projects');
  assert.equal(connection.active, true);

  const bobCfg = await (await call('/api/mcp/config', 'vos-bob')).json() as typeof aliceCfg;
  assert.ok(!(bobCfg.connections ?? []).some(c => c.id === connection.id), 'other users do not see the connection');
  const bobDisconnect = await call(`/api/mcp/connections/${encodeURIComponent(connection.id)}/disconnect`, 'vos-bob', { method: 'POST', body: '{}' });
  assert.equal(bobDisconnect.status, 404, 'other users cannot disconnect the connection');

  const disconnect = await call(`/api/mcp/connections/${encodeURIComponent(connection.id)}/disconnect`, 'vos-alice', { method: 'POST', body: '{}' });
  assert.equal(disconnect.status, 200);
  const afterCfg = await (await call('/api/mcp/config', 'vos-alice')).json() as typeof aliceCfg;
  assert.ok(!(afterCfg.connections ?? []).some(c => c.id === connection.id), 'disconnected client is removed');
  const afterGet = await call('/mcp', token, { method: 'GET', headers: { 'mcp-session-id': sessionId! } });
  assert.equal(afterGet.status, 404, 'disconnecting the client kills its MCP session');
});

test('agents fetch their own MCP token and sessionless requests merge into one connection row', async t => {
  const { call } = await fixture(t);
  assert.equal((await call('/api/mcp/agents/token', undefined, { method: 'POST', body: JSON.stringify({ agent: 'dsh' }) })).status, 401);

  const issue = (token: string, agent: string, version?: string) => call('/api/mcp/agents/token', token, {
    method: 'POST',
    body: JSON.stringify({ agent, ...(version ? { version } : {}) }),
  });
  const dshRes = await issue('vos-alice', 'dsh-mcp-client', '0.0.1');
  assert.equal(dshRes.status, 200);
  const dsh = await dshRes.json() as { agent: string; token: string; expiresAt: string; endpoint?: string };
  assert.equal(dsh.agent, 'dsh');
  assert.ok(dsh.token.startsWith('otv_mcp_'));
  assert.ok(dsh.expiresAt);
  assert.match(dsh.endpoint ?? '', /\/mcp$/);
  const dshAgain = await (await issue('vos-alice', 'dsh')).json() as typeof dsh;
  assert.equal(dshAgain.token, dsh.token, 're-issuing for the same agent reuses the token');

  const claudeRes = await issue('vos-alice', 'claude-code', '2.1.0');
  assert.equal(claudeRes.status, 200);
  const claude = await claudeRes.json() as typeof dsh;
  assert.equal(claude.agent, 'claude-code');
  assert.notEqual(claude.token, dsh.token);
  const legacyCfg = await (await call('/api/mcp/config', 'vos-alice')).json() as { clients: Array<{ httpConfigText: string }> };
  const legacyToken = JSON.parse(legacyCfg.clients[0].httpConfigText).mcpServers.opentv.headers.Authorization.slice('Bearer '.length) as string;
  assert.notEqual(legacyToken, dsh.token, 'agent-bound tokens are separate from the generic config token');
  assert.equal((await issue(dsh.token, 'claude-code')).status, 403, 'an agent token cannot mint another agent identity');

  const init = await call('/mcp', dsh.token, {
    method: 'POST',
    headers: { accept: 'application/json, text/event-stream' },
    body: rpc('initialize', 1, { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'dsh-mcp-client', version: '0.0.1' } }),
  });
  assert.equal(init.status, 200);
  const sessionId = init.headers.get('mcp-session-id');
  assert.ok(sessionId);
  const notify = await call('/mcp', dsh.token, {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  });
  assert.equal(notify.status, 202, 'sessionless notification accepted');
  const toolRes = await call('/mcp', dsh.token, {
    method: 'POST',
    headers: { accept: 'application/json, text/event-stream', 'mcp-session-id': sessionId! },
    body: rpc('tools/call', 2, { name: 'opentv_list_projects', arguments: {} }),
  });
  assert.equal(toolRes.status, 200);

  const claudePing = await call('/mcp', claude.token, { method: 'POST', body: rpc('ping', 1) });
  assert.equal(claudePing.status, 200, 'sessionless call before initialize is accepted');
  const claudeInit = await call('/mcp', claude.token, {
    method: 'POST',
    headers: { accept: 'application/json, text/event-stream' },
    body: rpc('initialize', 1, { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-ai', version: '2.1.0' } }),
  });
  assert.equal(claudeInit.status, 200);

  const cfg = await (await call('/api/mcp/config', 'vos-alice')).json() as {
    connections?: Array<{ id: string; clientApp: string; agent?: string; clientName?: string; clientVersion?: string; username?: string; via: string; requests: number; toolCalls: number; lastTool?: string; active: boolean }>;
  };
  const rows = cfg.connections ?? [];
  assert.equal(rows.length, 2, 'one row per agent token despite sessionless requests and reconnects');
  const dshRow = rows.find(row => row.agent === 'dsh');
  assert.ok(dshRow, 'dsh connection is keyed by its agent token');
  assert.ok(dshRow.id.startsWith('token:'));
  assert.equal(dshRow.clientApp, 'dsh');
  assert.equal(dshRow.clientName, 'dsh-mcp-client');
  assert.equal(dshRow.clientVersion, '0.0.1');
  assert.equal(dshRow.username, 'alice');
  assert.equal(dshRow.via, 'mcp-token');
  assert.equal(dshRow.requests, 3);
  assert.equal(dshRow.toolCalls, 1);
  assert.equal(dshRow.lastTool, 'opentv_list_projects');
  assert.equal(dshRow.active, true);
  const claudeRow = rows.find(row => row.agent === 'claude-code');
  assert.ok(claudeRow, 'claude connection is keyed by its own token');
  assert.equal(claudeRow.clientApp, 'claude-code');
  assert.equal(claudeRow.clientName, 'claude-ai');
  assert.equal(claudeRow.clientVersion, '2.1.0');
  assert.equal(claudeRow.requests, 2);

  const bobCfg = await (await call('/api/mcp/config', 'vos-bob')).json() as typeof cfg;
  assert.equal((bobCfg.connections ?? []).length, 0, 'connections stay scoped to the owning user');

  const disconnect = await call(`/api/mcp/connections/${encodeURIComponent(dshRow.id)}/disconnect`, 'vos-alice', { method: 'POST', body: '{}' });
  assert.equal(disconnect.status, 200);
  const deadSession = await call('/mcp', dsh.token, { method: 'GET', headers: { 'mcp-session-id': sessionId! } });
  assert.equal(deadSession.status, 404, 'disconnecting removes the agent sessions');
  const afterCfg = await (await call('/api/mcp/config', 'vos-alice')).json() as typeof cfg;
  assert.ok(!(afterCfg.connections ?? []).some(row => row.id === dshRow.id));
  assert.ok((afterCfg.connections ?? []).some(row => row.agent === 'claude-code'), 'other agents stay connected');
});

test('agent-bound MCP tokens survive reload and self-rotation keeps the agent binding', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'otv-mcp-agent-tokens-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'tokens.json');
  const store = new OpenTvMcpTokenStore({ file });
  const identity = { key: 'sub-a', username: 'alice', sub: 'sub-a' };
  const issued = await store.issueForAgent(identity, 'dsh', '0.0.1');
  const resolved = await store.resolve(issued.token);
  assert.equal(resolved?.agent, 'dsh');
  assert.equal(resolved?.clientVersion, '0.0.1');

  const reloaded = new OpenTvMcpTokenStore({ file });
  assert.equal((await reloaded.resolve(issued.token))?.agent, 'dsh', 'agent binding survives OpenTV restart');
  const rotated = await reloaded.rotateToken(issued.token);
  assert.ok(rotated);
  assert.equal(await reloaded.resolve(issued.token), undefined);
  assert.equal((await reloaded.resolve(rotated.token))?.agent, 'dsh', 'self-rotation keeps the agent binding');

  const generic = await reloaded.rotate({ key: 'sub-a', username: 'alice', sub: 'sub-a' });
  assert.ok(await reloaded.resolve(rotated.token), 'legacy rotation does not revoke agent tokens');
  assert.equal((await reloaded.resolve(generic.token))?.agent, undefined);
});

test('LAN gateway fallback endpoint derives from the public host and skips loopback', async () => {
  const { vosLanGatewayMcpEndpoint } = await import('../server/vos-env.ts');
  assert.equal(
    vosLanGatewayMcpEndpoint('https://10.144.144.232:1180/app/com.ictrek.v-opentv/mcp', '/app/com.ictrek.v-opentv'),
    'http://10.144.144.232:1182/app/com.ictrek.v-opentv/mcp',
  );
  assert.equal(vosLanGatewayMcpEndpoint('http://127.0.0.1:41730/mcp', ''), undefined);
});
