import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parse } from 'yaml';
import { rendererPolicy } from '../server/renderer-policy.ts';
import { publicApiPrefix, publicApiUrl } from '../server/public-base.ts';
import { createTestViteModuleLoader } from './helpers/vite-loader.ts';

test('VOS mode allows same-origin iframe embedding only when enabled', () => {
  assert.match(rendererPolicy('', undefined, false, undefined, { VOS_MODE: 'true' }), /frame-ancestors 'self'/);
  assert.match(rendererPolicy('', undefined, false, undefined, {}), /frame-ancestors 'none'/);
});

test('VOS base path prefixes server-generated API URLs', () => {
  const env = { OPENTV_BASE_PATH: '/app/com.ictrek.v-opentv/' };
  assert.equal(publicApiPrefix(env), '/app/com.ictrek.v-opentv/api');
  assert.equal(
    publicApiUrl('/api/projects/p/assets/file?path=a.png', env),
    '/app/com.ictrek.v-opentv/api/projects/p/assets/file?path=a.png',
  );
  assert.equal(publicApiUrl('https://example.invalid/api/x', env), 'https://example.invalid/api/x');
  assert.equal(publicApiPrefix({}), '/api');
});

test('VOS PKCE verifier hash matches SHA-256', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { sha256Base64Url } = await vite.ssrLoadModule('/src/utils/vosAuth.ts') as {
    sha256Base64Url: (input: string) => Promise<string>;
  };
  assert.equal(await sha256Base64Url('abc'), 'ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0');
});

test('VOS remake requests carry the bearer token through apiFetch', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { remakeApi } = await vite.ssrLoadModule('/src/api/remake.ts') as {
    remakeApi: { listLibrary: () => Promise<{ items: unknown[]; total: number }> };
  };
  const calls: Array<{ url: string; headers: Headers }> = [];
  const originalFetch = globalThis.fetch;
  const previousWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = { __VOS_APP_CONTEXT__: { token: 'vos-test-token' } };
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), headers });
    return new Response(JSON.stringify({ items: [], total: 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (previousWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = previousWindow;
  });
  const result = await remakeApi.listLibrary();
  assert.deepEqual(result, { items: [], total: 0 });
  assert.equal(calls.length, 1);
  assert.match(calls[0]!.url, /\/api\/remake\/library$/);
  assert.equal(calls[0]!.headers.get('Authorization'), 'Bearer vos-test-token');
});

test('VOS locale normalization maps platform tags to supported app locales', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { normalizeVosLocale } = await vite.ssrLoadModule('/src/utils/vosLocale.ts') as {
    normalizeVosLocale: (value: unknown) => string | null;
  };
  assert.equal(normalizeVosLocale('zh-CN'), 'zh-CN');
  assert.equal(normalizeVosLocale('zh-TW'), 'zh-TW');
  assert.equal(normalizeVosLocale('zh_Hant'), 'zh-TW');
  assert.equal(normalizeVosLocale('zh-Hans-CN'), 'zh-CN');
  assert.equal(normalizeVosLocale('en-GB'), 'en-US');
  assert.equal(normalizeVosLocale('ja'), 'ja-JP');
  assert.equal(normalizeVosLocale('ko-KR'), 'ko-KR');
  assert.equal(normalizeVosLocale('fr-FR'), 'fr-FR');
  assert.equal(normalizeVosLocale('fr'), 'fr-FR');
  assert.equal(normalizeVosLocale('ru'), 'ru-RU');
  assert.equal(normalizeVosLocale('es-ES'), null);
  assert.equal(normalizeVosLocale({ data: { locale: 'en-US' } }), 'en-US');
  assert.equal(normalizeVosLocale({ preferences: { app: { locale: 'zh_CN' } } }), 'zh-CN');
});

test('VOS locale storage fallback prefers root keys then newest namespace', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { readStoredVosLocale } = await vite.ssrLoadModule('/src/utils/vosLocale.ts') as {
    readStoredVosLocale: (storage?: Storage | null) => string | null;
  };
  const entries = new Map<string, string>([
    ['VIVIBIT-5.5.9-preferences-locale', 'zh-CN'],
    ['VIVIBIT-5.5.10-preferences-locale', '{"value":"ja-JP"}'],
  ]);
  const storage = {
    get length() { return entries.size; },
    key: (i: number) => [...entries.keys()][i] ?? null,
    getItem: (k: string) => entries.get(k) ?? null,
  } as unknown as Storage;
  assert.equal(readStoredVosLocale(storage), 'ja-JP');
  entries.set('preferences-locale', '"en-US"');
  assert.equal(readStoredVosLocale(storage), 'en-US');
  entries.set('preferences-locale', '"es-ES"');
  assert.equal(readStoredVosLocale(storage), 'ja-JP', 'unrecognized root value falls through to valid keys');
});

test('VOS locale watcher waits for bridge, subscribes before snapshot and applies events', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { watchVosLocale } = await vite.ssrLoadModule('/src/utils/vosLocale.ts') as {
    watchVosLocale: (onChange: (locale: string) => void) => () => void;
  };
  type Handler = (state: unknown) => void;
  let eventHandler: Handler | undefined;
  const snapshot = new Promise(resolve => { setTimeout(() => resolve({ locale: 'en-US' }), 30); });
  const bridge = {
    broadcast: {
      on: (_event: string, fn: Handler) => {
        eventHandler = fn;
        queueMicrotask(() => fn({ locale: 'ja' }));
        return () => { eventHandler = undefined; };
      },
    },
    getState: () => snapshot,
  };
  const listeners = new Map<string, Set<() => void>>();
  const fakeWindow = {
    parent: {},
    localStorage: { length: 0, key: () => null, getItem: () => null },
    addEventListener: (type: string, fn: () => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: () => void) => listeners.get(type)?.delete(fn),
  };
  const g = globalThis as { window?: unknown };
  const previousWindow = g.window;
  g.window = fakeWindow;
  t.after(() => { if (previousWindow === undefined) delete g.window; else g.window = previousWindow; });

  const seen: string[] = [];
  const stop = watchVosLocale(locale => seen.push(locale));
  setTimeout(() => {
    (fakeWindow as { vos_platform?: unknown }).vos_platform = bridge;
  }, 30);
  await new Promise(resolve => setTimeout(resolve, 180));
  assert.deepEqual(seen, ['ja-JP'], 'late bridge event is not overwritten by stale snapshot');
  assert.equal(eventHandler !== undefined, true);
  stop();
  assert.equal(eventHandler, undefined, 'unsubscribe detaches bridge listener');
});

test('VOS manifest declares V-Scheduler dependency with Rust semver range', async () => {
  const manifest = parse(await readFile('ictrek.app/src/manifest.yml', 'utf8')) as {
    dependencies?: { apps?: Array<{ id: string; version: string; optional: boolean }> };
  };
  const scheduler = manifest.dependencies?.apps?.find(app => app.id === 'com.ictrek.v-scheduler');
  assert.deepEqual(scheduler, { id: 'com.ictrek.v-scheduler', version: '*', optional: false });
  assert.match(scheduler.version, /^[><=^~*\d.\s|+-]+$/);
});

test('VOS manual locale override ignores system mode and mirrored server defaults', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { hasManualVosLocaleOverride } = await vite.ssrLoadModule('/src/utils/vosLocale.ts') as {
    hasManualVosLocaleOverride: (input: {
      queryLang?: string | null;
      storedLocale?: string | null;
      serverLocale?: string;
      serverLocaleSource?: 'explicit' | 'migrated';
    }) => boolean;
  };
  // No choice or explicit "follow system" keeps following VOS across reloads.
  assert.equal(hasManualVosLocaleOverride({}), false);
  assert.equal(hasManualVosLocaleOverride({ storedLocale: 'system' }), false);
  assert.equal(hasManualVosLocaleOverride({ queryLang: 'system', storedLocale: 'en-US' }), false);
  // A concrete manual selection opts out.
  assert.equal(hasManualVosLocaleOverride({ storedLocale: 'en-US' }), true);
  assert.equal(hasManualVosLocaleOverride({ queryLang: 'ja', storedLocale: 'zh-CN' }), true);
  // Server defaults mirrored into localStorage by initial sync are not manual pins.
  assert.equal(hasManualVosLocaleOverride({
    storedLocale: 'zh-CN', serverLocale: 'zh-CN', serverLocaleSource: 'migrated',
  }), false);
  assert.equal(hasManualVosLocaleOverride({
    storedLocale: 'zh-CN', serverLocale: 'zh-CN',
  }), false);
  assert.equal(hasManualVosLocaleOverride({
    storedLocale: 'zh-CN', serverLocale: 'zh-CN', serverLocaleSource: 'explicit',
  }), true);
  // A failed-to-sync local choice differing from server still counts as manual.
  assert.equal(hasManualVosLocaleOverride({
    storedLocale: 'ko-KR', serverLocale: 'zh-CN', serverLocaleSource: 'migrated',
  }), true);
});
