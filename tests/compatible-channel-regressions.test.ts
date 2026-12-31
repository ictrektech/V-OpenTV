import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateCompatibleImage } from '../server/providers/compatible.ts';
import { checkCompatibleLimits } from '../server/providers/provider-support.ts';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { reconcileNodeParamsForModel } from '../shared/model-capabilities.ts';
import type { CanvasNode, ProviderConfig } from '../shared/types.ts';
import { needsProviderSetupForNode } from '../web/src/utils/providerReadiness.ts';
import { makeValidPng } from './fixtures/media.ts';

const channel = { providerId: 'studio', baseUrl: 'https://studio.invalid/v1' };
const image = { ...channel, model: 'gpt-image-2', prompt: 'Clouds' };
const clip = { id: 'clip', type: 'video' };

test('unavailable always-on videos preserve the saved audio preference', () => {
  const [model] = compatibleCatalog(channel, readCompatibleCatalog([
    { ...clip, available: false, capabilities: { audio_control: 'always-on' } },
  ]));
  assert.equal(model.available, false);
  for (const generateAudio of [false, undefined, true]) {
    assert.equal(reconcileNodeParamsForModel('video', { generateAudio }, model).generateAudio, undefined);
  }
});

test('generations fall back to a URL for blank base64 without replaying or forwarding credentials', async t => {
  const url = 'https://cdn.invalid/image.png';
  const calls: string[] = [];
  const png = makeValidPng();
  t.mock.method(globalThis, 'fetch', async (target: string, init: RequestInit) => {
    calls.push(target);
    if (target.endsWith('/generations')) {
      return Response.json({ data: [{ b64_json: '', url }, { b64_json: '  ', url: ' ' + url + ' ' },
        { b64_json: png.toString('base64'), url }] });
    }
    assert.equal(new Headers(init.headers).has('authorization'), false);
    return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
  });
  const outputs = await generateCompatibleImage({ ...image, apiKey: 'fixture' });
  assert.deepEqual(calls, [channel.baseUrl + '/images/generations', url, url]);
  assert.deepEqual(outputs, [png, png, png].map(buffer => ({ buffer, mimeType: 'image/png' })));
});

test('generations reject empty base64 without a usable URL', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [{ b64_json: '  ', url: ' ' }] }));
  await assert.rejects(generateCompatibleImage(image), /returned no images/);
});

test('Image Studio 202 generation jobs are polled and downloaded with provider credentials', async t => {
  const png = makeValidPng(1, 2, 3, 32, 32);
  const job = 'job_20261231_064835_de3e1500';
  const calls: Array<{ url: string; auth: string | null }> = [];
  let polls = 0;
  t.mock.method(globalThis, 'fetch', async (target: string, init: RequestInit) => {
    calls.push({ url: target, auth: new Headers(init.headers).get('authorization') });
    if (target.endsWith('/images/generations')) {
      return Response.json({
        id: job, object: 'image_studio.generation.job', status: 'queued', model: 'sd-turbo',
        image_studio_job: { job_id: job, status: 'queued', outputs: [] },
      }, { status: 202 });
    }
    if (target === 'http://image-studio-backend:5000/api/v1/jobs/' + job) {
      polls += 1;
      return Response.json({
        job_id: job, status: polls < 2 ? 'running' : 'succeeded',
        outputs: polls < 2 ? [] : ['output.png'], error: '',
      });
    }
    if (target === 'http://image-studio-backend:5000/api/v1/outputs/' + job + '/output.png') {
      return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
    }
    throw new Error('unexpected request: ' + target);
  });
  const progress: string[] = [];
  const outputs = await generateCompatibleImage({
    ...image, apiKey: 'vos-token', onProgress: status => { progress.push(status); },
  });
  assert.deepEqual(outputs, [{ buffer: png, mimeType: 'image/png' }]);
  assert.deepEqual(calls, [
    { url: channel.baseUrl + '/images/generations', auth: 'Bearer vos-token' },
    { url: 'http://image-studio-backend:5000/api/v1/jobs/' + job, auth: 'Bearer vos-token' },
    { url: 'http://image-studio-backend:5000/api/v1/jobs/' + job, auth: 'Bearer vos-token' },
    { url: 'http://image-studio-backend:5000/api/v1/outputs/' + job + '/output.png', auth: 'Bearer vos-token' },
  ]);
  assert.deepEqual(progress, ['running', 'succeeded']);
});

test('Image Studio 202 edit jobs are polled and downloaded with provider credentials', async t => {
  const png = makeValidPng(1, 2, 3, 32, 32);
  const job = 'job_20261231_064836_de3e1500';
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (target: string, init: RequestInit) => {
    calls.push(target);
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer vos-token');
    if (target.endsWith('/images/edits')) {
      return Response.json({
        id: job, object: 'image_studio.generation.job', status: 'queued',
        image_studio_job: { job_id: job, status: 'queued', outputs: [] },
      }, { status: 202 });
    }
    if (target === 'http://image-studio-backend:5000/api/v1/jobs/' + job) {
      return Response.json({ job_id: job, status: 'succeeded', outputs: ['out.png'], error: '' });
    }
    if (target === 'http://image-studio-backend:5000/api/v1/outputs/' + job + '/out.png') {
      return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
    }
    throw new Error('unexpected request: ' + target);
  });
  const outputs = await generateCompatibleImage({ ...image, apiKey: 'vos-token', referenceImages: [png] });
  assert.deepEqual(outputs, [{ buffer: png, mimeType: 'image/png' }]);
  assert.deepEqual(calls, [
    channel.baseUrl + '/images/edits',
    'http://image-studio-backend:5000/api/v1/jobs/' + job,
    'http://image-studio-backend:5000/api/v1/outputs/' + job + '/out.png',
  ]);
});

test('failed Image Studio jobs surface the job error without retrying', async t => {
  const job = 'job_20261231_064837_de3e1500';
  let polls = 0;
  t.mock.method(globalThis, 'fetch', async (target: string) => {
    if (target.endsWith('/images/generations')) {
      return Response.json({
        id: job, object: 'image_studio.generation.job', status: 'queued',
        image_studio_job: { job_id: job, status: 'queued', outputs: [] },
      }, { status: 202 });
    }
    if (target === 'http://image-studio-backend:5000/api/v1/jobs/' + job) {
      polls += 1;
      return Response.json({ job_id: job, status: 'failed', outputs: [], error: 'model not loaded' });
    }
    throw new Error('unexpected request: ' + target);
  });
  await assert.rejects(generateCompatibleImage(image), /Image job failed: model not loaded/);
  assert.equal(polls, 1);
});

test('catalog readiness tolerates a legacy descriptor missing its nested declaration', () => {
  const [model] = compatibleCatalog(channel, readCompatibleCatalog([clip]));
  Reflect.deleteProperty(model.compatible!, 'declared');
  const provider: ProviderConfig = {
    id: channel.providerId, name: 'Studio', kind: 'openai-compatible', enabled: true, hasApiKey: true, baseUrl: channel.baseUrl,
  };
  const node: CanvasNode = {
    id: 'video', type: 'video', position: { x: 0, y: 0 },
    data: { nodeType: 'video', label: 'Clip', status: 'idle', model: model.id, providerId: provider.id },
  };
  const account = { mode: 'byok', signedIn: false, connectorInstalled: true, checkedAt: '' } as const;
  assert.equal(needsProviderSetupForNode(node, account, [provider], true, [model]), false);
  assert.equal(needsProviderSetupForNode(node, account, [provider], true, [{ ...model, available: false }]), true);
});

test('legacy capabilities cannot mask tighter manual declarations at dispatch', () => {
  const [saved] = compatibleCatalog(channel, readCompatibleCatalog([clip]));
  const [model] = compatibleCatalog({ ...channel, customModels: [{
    ...saved, capabilities: { maxInputImages: 8, maxInputVideos: 2 },
    compatible: { source: 'manual', protocol: 'openai-videos', declared: { maxInputImages: 1, maxInputVideos: 0 } },
  }] }, new Map());
  assert.throws(() => checkCompatibleLimits(model, { image: 'start', lastImage: 'end' }), /at most 1/);
  assert.throws(() => checkCompatibleLimits(model, { video: 'input' }), /does not support input videos/);
});

test('duplicate gateway rows enforce the tightest valid image and video limits in either order', () => {
  const rows = [
    { ...clip, capabilities: { max_input_images: 6, max_input_videos: 0 } },
    { ...clip, id: ' clip ', capabilities: { max_reference_images: 2, max_input_videos: 3 } },
    { ...clip, capabilities: { max_input_images: -1, max_input_videos: 0.5 } },
  ];
  for (const entries of [rows, rows.toReversed()]) {
    const [model] = compatibleCatalog(channel, readCompatibleCatalog(entries));
    checkCompatibleLimits(model, { referenceImages: ['one', 'two'] });
    assert.throws(() => checkCompatibleLimits(model, { referenceImages: ['one', 'two', 'three'] }), /at most 2/);
    assert.throws(() => checkCompatibleLimits(model, { video: 'source' }), /does not support input videos/);
  }
});

test('duplicate zero limits distinguish reference images from first frames', () => {
  const row = { ...clip, capabilities: { first_frame: true, max_reference_images: 3 } };
  const [frames] = compatibleCatalog(channel, readCompatibleCatalog([row, { ...clip, capabilities: { max_reference_images: 0 } }]));
  assert.deepEqual(frames.supportedModes, ['text-to-video', 'image-to-video']);
  const [text] = compatibleCatalog(channel, readCompatibleCatalog([row, { ...clip, capabilities: { max_input_images: 0 } }]));
  assert.deepEqual(text.supportedModes, ['text-to-video']);
});
