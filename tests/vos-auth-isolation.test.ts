import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { createServer } from './fixtures/server.ts';

const USERINFO_URL = 'http://vos.test/v1000/oauth2/userinfo';

function fixtureFetch(users: Map<string, { sub: string; preferred_username: string }>, calls: string[]) {
  return async (input: string | URL | Request, init?: RequestInit) => {
    assert.equal(String(input), USERINFO_URL);
    const header = new Headers(init?.headers).get('authorization') ?? '';
    const token = header.replace(/^Bearer\s+/i, '');
    if (token === 'envelope-error') return Response.json({ code: 10001, msg: 'invalid token' });
    const claims = users.get(token);
    if (!claims) return Response.json({ code: 10001, msg: 'invalid token' });
    calls.push(token);
    return Response.json({ code: 0, data: claims });
  };
}

async function fixture(t: TestContext, users = new Map([
  ['token-a', { sub: 'sub-alice', preferred_username: 'alice' }],
  ['token-b', { sub: 'sub-bob', preferred_username: 'bob' }],
  ['service-token', { sub: 'com.ictrek.v-opentv', preferred_username: 'com.ictrek.v-opentv' }],
])) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'opentv-vos-auth-'));
  const calls: string[] = [];
  const server = await createServer({
    projectsDir: path.join(root, 'projects'),
    configPath: path.join(root, 'config.json'),
    templatesPath: path.join(root, 'templates.json'),
    enableWatcher: false,
    writeRuntimeState: false,
    vosMode: true,
    vosAuth: { userinfoUrl: USERINFO_URL, fetch: fixtureFetch(users, calls) },
  });
  const cleanup = async () => {
    await server.close();
    await rm(root, { recursive: true, force: true });
  };
  t.after(cleanup);
  const request = (url: string, token?: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (init.body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
    return server.app.request(url, { ...init, headers });
  };
  return { ...server, root, calls, request };
}

test('VOS API requires a verified user token', async t => {
  const { request, calls } = await fixture(t);
  assert.equal((await request('/api/health')).status, 200);
  assert.equal((await request('/api/projects')).status, 401);
  assert.equal((await request('/api/projects', 'unknown')).status, 401);
  assert.equal((await request('/api/projects', 'envelope-error')).status, 401);
  assert.equal((await request('/api/projects', 'service-token')).status, 401);
  calls.length = 0;
  assert.equal((await request('/api/projects', 'token-a')).status, 200);
  assert.equal((await request('/api/projects', 'token-a')).status, 200);
  assert.deepEqual(calls, ['token-a'], 'validated tokens are cached briefly');
  assert.equal((await request('/mcp')).status, 401);
});

test('VOS query tokens are accepted for GET only', async t => {
  const { request } = await fixture(t);
  assert.equal((await request('/api/projects?token=token-a')).status, 200);
  assert.equal((await request('/api/projects?token=token-a', undefined, { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await request('/api/projects', 'token-a', { method: 'POST', body: '{"name":"A"}' })).status, 201);
});

test('VOS projects and user data are isolated per account', async t => {
  const { request, root } = await fixture(t);
  const created = await request('/api/projects', 'token-a', { method: 'POST', body: '{"name":"Alice secret"}' });
  assert.equal(created.status, 201);
  const { project } = await created.json() as { project: { id: string } };
  const projectUrl = `/api/projects/${project.id}`;

  const aliceList = await (await request('/api/projects', 'token-a')).json() as { projects: Array<{ id: string }> };
  assert.deepEqual(aliceList.projects.map(item => item.id), [project.id]);
  const bobList = await (await request('/api/projects', 'token-b')).json() as { projects: Array<{ id: string }> };
  assert.deepEqual(bobList.projects, []);
  assert.equal((await request(projectUrl, 'token-b')).status, 404);
  assert.equal((await request(projectUrl, 'token-b', { method: 'PATCH', body: '{"name":"stolen"}' })).status, 404);
  assert.equal((await request(projectUrl, 'token-b', { method: 'DELETE' })).status, 404);
  assert.equal((await request(projectUrl, 'token-a')).status, 200);

  const material = await request('/api/materials', 'token-a', {
    method: 'POST', body: JSON.stringify({ name: 'Alice asset', category: 'character', promptSnippet: 'private' }),
  });
  assert.equal(material.status, 201);
  const aliceMaterials = await (await request('/api/materials', 'token-a')).text();
  assert.match(aliceMaterials, /Alice asset/);
  const bobMaterials = await (await request('/api/materials', 'token-b')).text();
  assert.doesNotMatch(bobMaterials, /Alice asset/);

  // The owner registry lives inside the private project store and survives restarts.
  const { readFile } = await import('node:fs/promises');
  const owners = JSON.parse(await readFile(path.join(root, 'projects', '.vos-owners.json'), 'utf8')) as {
    owners: Record<string, string>;
  };
  assert.equal(owners.owners[project.id], 'sub-alice');
});

test('VOS provider, settings and template storage are isolated per account', async t => {
  const { request, root } = await fixture(t);
  const settingsPatch = await request('/api/settings', 'token-a', {
    method: 'PATCH', body: JSON.stringify({ followUpBehavior: 'queue' }),
  });
  assert.equal(settingsPatch.status, 200);
  const aliceSettings = await (await request('/api/settings', 'token-a')).json() as {
    settings: { followUpBehavior?: string };
  };
  const bobSettings = await (await request('/api/settings', 'token-b')).json() as {
    settings: { followUpBehavior?: string };
  };
  assert.equal(aliceSettings.settings.followUpBehavior, 'queue');
  assert.equal(bobSettings.settings.followUpBehavior, 'steer');
  const bobSettingsPatch = await request('/api/settings', 'token-b', {
    method: 'PATCH', body: JSON.stringify({ followUpBehavior: 'steer' }),
  });
  assert.equal(bobSettingsPatch.status, 200);

  const provider = await request('/api/providers', 'token-a', {
    method: 'POST',
    body: JSON.stringify({
      id: 'alice-gateway', kind: 'openai-compatible',
      baseUrl: 'https://alice.example.invalid/v1', apiKey: 'sk-alice', name: 'Alice Gateway',
    }),
  });
  assert.equal(provider.status, 200);
  const aliceProviders = await (await request('/api/providers', 'token-a')).text();
  const bobProviders = await (await request('/api/providers', 'token-b')).text();
  assert.match(aliceProviders, /alice-gateway/);
  assert.doesNotMatch(bobProviders, /alice-gateway/);

  const aliceTemplate = await request('/api/templates', 'token-a', {
    method: 'POST', body: JSON.stringify({ name: 'Alice Private Template', nodes: [] }),
  });
  const bobTemplate = await request('/api/templates', 'token-b', {
    method: 'POST', body: JSON.stringify({ name: 'Bob Private Template', nodes: [] }),
  });
  assert.equal(aliceTemplate.status, 201);
  assert.equal(bobTemplate.status, 201);
  const { readdir, readFile } = await import('node:fs/promises');
  const usersDir = path.join(root, '.users');
  const hashes = await readdir(usersDir);
  assert.equal(hashes.length, 2, 'each account gets its own storage directory');
  const templateFiles = await Promise.all(hashes.map(hash =>
    readFile(path.join(usersDir, hash, 'templates.json'), 'utf8')));
  assert.equal(templateFiles.filter(text => text.includes('Alice Private Template')).length, 1);
  assert.equal(templateFiles.filter(text => text.includes('Bob Private Template')).length, 1);
  const configFiles = await Promise.all(hashes.map(hash =>
    readFile(path.join(usersDir, hash, 'config.json'), 'utf8')));
  assert.equal(configFiles.filter(text => text.includes('alice-gateway')).length, 1);
  assert.equal(configFiles.filter(text => text.includes('"followUpBehavior": "queue"')).length, 1);
});

test('VOS token verification survives userinfo transport failures', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'opentv-vos-auth-down-'));
  const server = await createServer({
    projectsDir: path.join(root, 'projects'),
    configPath: path.join(root, 'config.json'),
    templatesPath: path.join(root, 'templates.json'),
    enableWatcher: false,
    writeRuntimeState: false,
    vosMode: true,
    vosAuth: { userinfoUrl: USERINFO_URL, fetch: async () => { throw new Error('offline'); } },
  });
  t.after(async () => {
    await server.close();
    await rm(root, { recursive: true, force: true });
  });
  const response = await server.app.request('/api/projects', { headers: { Authorization: 'Bearer token-a' } });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).code, 'auth_unavailable');
});
