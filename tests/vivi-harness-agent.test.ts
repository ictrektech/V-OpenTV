import assert from 'node:assert/strict';
import test from 'node:test';
import { registerTurn, turnToken, verifyTurnToken } from '../server/local-auth.ts';
import { selectableAgents, defaultAgentId } from '../shared/agent-selection.ts';
import {
  buildViviHarnessPrompt,
  discoverViviHarnessAgent,
  runViviHarnessTurn,
  VIVI_HARNESS_AGENT_ID,
} from '../server/agents/vivi-harness.ts';
import type { LocalAgentInfo } from '../shared/types.ts';

const okJson = (body: unknown, status = 200, headers?: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

test('turn token auth matches by turn key across hosts and expires on unregister', () => {
  const localUrl = 'http://127.0.0.1:41730/mcp?turn=turn-test-1';
  const remoteUrl = 'http://v-opentv:41730/mcp?turn=turn-test-1';
  const unregister = registerTurn(localUrl);
  const token = turnToken(localUrl);
  assert.ok(token);
  assert.equal(turnToken(remoteUrl), token);
  const goodReq = new Request(remoteUrl, { headers: { Authorization: `Bearer ${token}` } });
  const badReq = new Request(remoteUrl, { headers: { Authorization: 'Bearer wrong-token' } });
  assert.equal(verifyTurnToken(goodReq), true);
  assert.equal(verifyTurnToken(badReq), false);
  unregister();
  assert.equal(verifyTurnToken(goodReq), false);
});

test('vivi-harness is selectable without becoming a custom CLI agent', () => {
  const info = {
    id: VIVI_HARNESS_AGENT_ID, label: 'ViviHarness', bin: 'v-harness',
    installed: true, models: ['default'], supportsMcp: true,
  } as LocalAgentInfo;
  const custom = { ...info, id: 'my-custom', isCustom: true } as LocalAgentInfo;
  assert.deepEqual(selectableAgents([info, custom]), [info]);
  assert.equal(defaultAgentId('vivi-harness'), 'vivi-harness');
});

test('discoverViviHarnessAgent only appears when the gateway health probe succeeds', async () => {
  const calls: string[] = [];
  const fetchImpl = (async (url: string | URL | Request) => {
    const u = String(url);
    calls.push(u);
    if (u.endsWith('/__vh/health')) return okJson({ ok: true, capabilities: {} });
    if (u.includes('/v1000/app/list')) {
      return okJson({ data: [{ app_id: 'com.ictrek.v-harness', version: '0.3.0-test', state: 'installed' }] });
    }
    return new Response('not found', { status: 404 });
  }) as typeof fetch;

  const found = await discoverViviHarnessAgent({ token: 'vos-token', baseUrl: 'http://v-harness:8080', fetchImpl });
  assert.ok(found);
  assert.equal(found.id, 'vivi-harness');
  assert.equal(found.label, 'ViviHarness');
  assert.equal(found.probeState, 'ready');
  assert.equal(found.icon, 'vivi-harness');
  assert.equal(found.version, '0.3.0-test');
  assert.deepEqual(found.models, ['default']);

  const anonymous = await discoverViviHarnessAgent({ baseUrl: 'http://v-harness:8080', fetchImpl });
  assert.ok(anonymous);
  assert.equal(anonymous.probeState, 'auth_required');

  const downFetch = (async () => new Response('down', { status: 502 })) as typeof fetch;
  assert.equal(await discoverViviHarnessAgent({ token: 't', baseUrl: 'http://down:8080', fetchImpl: downFetch }), null);
  assert.ok(calls.length >= 2);
});

test('buildViviHarnessPrompt respects 8 KiB JSON limit with CJK content and keeps user_query', () => {
  const requestId = '123e4567-e89b-12d3-a456-426614174000';
  const query = '请把第二幕改成雨夜追车，保留女主红色风衣。'.repeat(20);
  const text = buildViviHarnessPrompt({
    requestId,
    prompt: `<opentv_turn><environment>{"revision":3}</environment><mounted_skills>${'技能'.repeat(3000)}</mounted_skills><user_request>${query}</user_request></opentv_turn>`,
    instructions: '画布导演规则：' + '先检查节点依赖再生成。'.repeat(3000),
    mcpGuide: 'MCP: http://v-opentv:41730/mcp?turn=abc',
  });
  assert.ok(Buffer.byteLength(JSON.stringify({ requestId, text }), 'utf8') <= 8192);
  assert.ok(text.includes(query));
  assert.ok(text.includes('<environment>'));
});

test('runViviHarnessTurn creates one remote session, polls new events, and reuses threadId', async () => {
  const requestedUrls: string[] = [];
  let createCount = 0;
  const promptBodies: Array<{ text: string; requestId: string }> = [];
  let step = -1; // -1 = baseline read before next prompt; 0.. = poll after prompt
  let nextSeq = 6;
  const history: unknown[] = [{ seq: 5, time: 1, type: 'assistant-text', turn: 0, text: 'OLD' }];

  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    requestedUrls.push(url);
    const method = init?.method ?? 'GET';
    if (url.endsWith('/__vh/api/v1/sessions') && method === 'POST') {
      createCount += 1;
      return okJson({ sessionId: `remote-sess-${createCount}` }, 201);
    }
    if (url.includes('/prompts') && method === 'POST') {
      const body = JSON.parse(String(init?.body));
      assert.ok(Buffer.byteLength(String(init?.body), 'utf8') <= 8192);
      promptBodies.push(body);
      step = 0;
      return okJson({ requestId: body.requestId, accepted: true }, 202);
    }
    if (url.endsWith('/events') && method === 'GET') {
      if (step === -1) return okJson({ cursor: nextSeq - 1, beforeSeq: null, events: [...history] });
      step += 1;
      if (step === 1) {
        history.push(
          { seq: nextSeq++, time: 2, type: 'prompt-recorded', requestId: promptBodies.at(-1)!.requestId },
          { seq: nextSeq++, time: 3, type: 'assistant-text', turn: 1, text: '第一段回复' },
        );
      } else if (step === 2) {
        history.push(
          { seq: nextSeq++, time: 4, type: 'assistant-text', turn: 1, text: '第二段回复' },
          { seq: nextSeq++, time: 5, type: 'turn-ended', turn: 1, outcome: 'completed' },
        );
      }
      return okJson({ cursor: nextSeq - 1, beforeSeq: null, events: [...history] });
    }
    throw new Error('Unexpected fetch: ' + method + ' ' + url);
  }) as typeof fetch;

  const deltas: string[] = [];
  let completed = '';
  let savedThread = '';
  const callbacks = {
    onThreadId: async (id: string) => { savedThread = id; },
    onStatus: async () => {},
    onMessageDelta: async (_id: string, delta: string) => { deltas.push(delta); },
    onMessageComplete: async (_id: string, text: string) => { completed = text; },
  };

  await runViviHarnessTurn({
    session: { id: 's1', threadId: undefined, mode: 'auto', agentId: 'vivi-harness' },
    prompt: '<user_request>你好</user_request>',
    instructions: 'instructions',
    token: 'vos-token',
    baseUrl: 'http://v-harness:8080',
    fetchImpl,
    pollMs: 5, idleTimeoutMs: 5000, startupTimeoutMs: 5000,
    callbacks,
  });

  assert.equal(savedThread, 'vivi:remote-sess-1');
  assert.equal(completed, '第一段回复\n\n第二段回复');
  assert.equal(deltas.length, 2);
  assert.equal(createCount, 1);
  assert.ok(promptBodies[0].text.includes('你好'));

  await runViviHarnessTurn({
    session: { id: 's1', threadId: 'vivi:remote-sess-1', mode: 'plan', agentId: 'vivi-harness' },
    prompt: '<user_request>第二轮</user_request>',
    instructions: 'instructions',
    token: 'vos-token',
    baseUrl: 'http://v-harness:8080',
    fetchImpl,
    pollMs: 5, idleTimeoutMs: 5000, startupTimeoutMs: 5000,
    callbacks,
  });
  assert.equal(createCount, 1, 'second turn reuses the ViviHarness session');
  assert.ok(promptBodies[1].text.includes('第二轮'));
  assert.ok(requestedUrls.every(u => !u.includes('undefined')));
});

test('runViviHarnessTurn retries 503 cold start on session creation and surfaces blocked outcome', async () => {
  let createAttempts = 0;
  let stage: 'init' | 'run' = 'init';
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    if (url.endsWith('/sessions') && method === 'POST') {
      createAttempts += 1;
      if (createAttempts === 1) return okJson({ error: 'instance-unavailable' }, 503);
      return okJson({ sessionId: 'sess-cold' }, 201);
    }
    if (url.endsWith('/prompts')) return okJson({ accepted: true, requestId: 'x' }, 202);
    if (url.endsWith('/events')) {
      if (stage === 'init') {
        stage = 'run';
        return okJson({ cursor: 0, beforeSeq: null, events: [] });
      }
      return okJson({
        cursor: 3,
        beforeSeq: null,
        events: [
          { seq: 1, time: 1, type: 'assistant-text', turn: 1, text: '半段答案' },
          { seq: 2, time: 2, type: 'turn-ended', turn: 1, outcome: 'blocked' },
        ],
      });
    }
    return new Response('bad route', { status: 404 });
  }) as typeof fetch;

  await assert.rejects(
    runViviHarnessTurn({
      session: { id: 's2', threadId: undefined, mode: 'auto', agentId: 'vivi-harness' },
      prompt: '<user_request>测试</user_request>',
      instructions: '',
      token: 'vos-token',
      baseUrl: 'http://v-harness:8080',
      fetchImpl,
      pollMs: 5, idleTimeoutMs: 5000, startupTimeoutMs: 5000,
      callbacks: {
        onThreadId: async () => {},
        onStatus: async () => {},
        onMessageDelta: async () => {},
        onMessageComplete: async () => { throw new Error('should not complete on blocked'); },
      },
    }),
    /approval or policy/,
  );
  assert.equal(createAttempts, 2);
});

test('runViviHarnessTurn aborts without leaving a hung poll', async () => {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 40).unref();
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === 'POST' && url.endsWith('/sessions')) return okJson({ sessionId: 'sess-abort' }, 201);
    if (url.endsWith('/events')) return okJson({ cursor: -1, beforeSeq: null, events: [] });
    return okJson({ accepted: true }, 202);
  }) as typeof fetch;
  await assert.rejects(
    runViviHarnessTurn({
      session: { id: 's3', threadId: undefined, mode: 'plan', agentId: 'vivi-harness' },
      prompt: 'hi', instructions: '', token: 't', baseUrl: 'http://v-harness:8080',
      fetchImpl, pollMs: 60_000, signal: controller.signal,
      callbacks: { onThreadId: async () => {}, onStatus: async () => {}, onMessageDelta: async () => {}, onMessageComplete: async () => {} },
    }),
    /stopped/,
  );
});
