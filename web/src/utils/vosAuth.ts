import { isAppApiPath } from './basePath.ts';

interface VosTokenSet {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  refresh_token?: string;
}

interface VosOAuth2 {
  authorize(params: {
    client_id: string;
    response_type: 'code';
    scope: string;
    state: string;
    nonce?: string;
    code_challenge: string;
    code_challenge_method: 'S256';
  }): Promise<{ code: string; state?: string; redirect_uri?: string }>;
  token(params: {
    grant_type: 'authorization_code' | 'refresh_token';
    code?: string;
    code_verifier?: string;
    refresh_token?: string;
    client_id: string;
  }): Promise<VosTokenSet>;
}

declare global {
  interface Window {
    vos_platform?: { api?: { v1000?: { oauth2?: VosOAuth2 } } };
    __VOS_APP_CONTEXT__?: { accessToken?: string; token?: string };
    __VOS_ACCESS_TOKEN__?: string;
  }
}

const CLIENT_ID = 'com.ictrek.v-opentv';
const SCOPE = 'openid profile email';
const DETECT_TIMEOUT_MS = 3000;
const EXPIRY_MARGIN_MS = 60_000;
const NEGATIVE_PROBE_TTL_MS = 5_000;

let tokenSet: VosTokenSet | null = null;
let expiresAt = 0;
let pending: Promise<string | null> | null = null;
let negativeProbedAt = 0;

function oauth2(): VosOAuth2 | null {
  if (typeof window === 'undefined') return null;
  const api = window.vos_platform?.api?.v1000?.oauth2;
  if (!api?.authorize || !api?.token) return null;
  return api;
}

function base64Url(bytes: Uint8Array): string {
  let raw = '';
  for (let i = 0; i < bytes.length; i += 1) raw += String.fromCharCode(bytes[i] ?? 0);
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomBase64Url(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

// Pure JS SHA-256 fallback for VOS deployments served over plain HTTP,
// where WebCrypto subtle is unavailable outside secure contexts.
function sha256Bytes(message: Uint8Array): Uint8Array {
  const k = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLength = message.length * 8;
  const paddedLength = (((message.length + 9 + 63) >> 6) << 6);
  const padded = new Uint8Array(paddedLength);
  padded.set(message);
  padded[message.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(paddedLength - 4, bitLength >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }
    let a = h[0]!, b = h[1]!, c = h[2]!, d = h[3]!, e = h[4]!, f = h[5]!, g = h[6]!, hh = h[7]!;
    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + s1 + ch + k[i]! + w[i]!) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h[0] = (h[0]! + a) >>> 0; h[1] = (h[1]! + b) >>> 0; h[2] = (h[2]! + c) >>> 0; h[3] = (h[3]! + d) >>> 0;
    h[4] = (h[4]! + e) >>> 0; h[5] = (h[5]! + f) >>> 0; h[6] = (h[6]! + g) >>> 0; h[7] = (h[7]! + hh) >>> 0;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i += 1) outView.setUint32(i * 4, h[i]!);
  return out;
}

export async function sha256Base64Url(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (globalThis.crypto?.subtle) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return base64Url(new Uint8Array(digest));
    } catch {
      // fail-open: insecure HTTP contexts have no WebCrypto subtle; use pure JS SHA-256.
    }
  }
  return base64Url(sha256Bytes(bytes));
}

function legacyAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  const ctx = window.__VOS_APP_CONTEXT__;
  for (const candidate of [ctx?.accessToken, ctx?.token, window.__VOS_ACCESS_TOKEN__]) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  return null;
}

function shouldProbeBridge(): boolean {
  if (typeof window === 'undefined' || window.parent === window) return false;
  // VOS injects the bridge into same-origin iframes after iframe load; the
  // portal hash route does not guarantee a hostChrome query parameter.
  return true;
}

async function waitForBridge(timeoutMs = DETECT_TIMEOUT_MS): Promise<VosOAuth2 | null> {
  const existing = oauth2();
  if (existing) return existing;
  if (!shouldProbeBridge()) return null;
  if (Date.now() - negativeProbedAt < NEGATIVE_PROBE_TTL_MS) return null;
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    await new Promise(resolve => setTimeout(resolve, 50));
    const api = oauth2();
    if (api) return api;
  }
  negativeProbedAt = Date.now();
  return null;
}

function remember(set: VosTokenSet): void {
  tokenSet = set;
  expiresAt = Date.now() + (set.expires_in ?? 3600) * 1000;
}

function withTimeout<T>(promise: Promise<T>, ms = 30_000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('VOS auth timeout')), ms)),
  ]);
}

async function acquire(api: VosOAuth2): Promise<string | null> {
  try {
    if (tokenSet?.refresh_token) {
      const refreshed = await withTimeout(api.token({
        grant_type: 'refresh_token',
        refresh_token: tokenSet.refresh_token,
        client_id: CLIENT_ID,
      }));
      if (refreshed?.access_token) {
        remember(refreshed);
        return refreshed.access_token;
      }
    }
    const verifier = randomBase64Url(48);
    const state = randomBase64Url(16);
    const nonce = randomBase64Url(16);
    const authorization = await withTimeout(api.authorize({
      client_id: CLIENT_ID,
      response_type: 'code',
      scope: SCOPE,
      state,
      nonce,
      code_challenge: await sha256Base64Url(verifier),
      code_challenge_method: 'S256',
    }));
    if (authorization.state && authorization.state !== state) throw new Error('VOS OIDC state mismatch');
    if (!authorization.code) return null;
    const granted = await withTimeout(api.token({
      grant_type: 'authorization_code',
      code: authorization.code,
      code_verifier: verifier,
      client_id: CLIENT_ID,
    }));
    if (!granted?.access_token) return null;
    remember(granted);
    return granted.access_token;
  } catch (error) {
    console.warn('[v-opentv] VOS sign-in failed', error);
    return null;
  }
}

export function getCachedVOSAccessToken(): string | null {
  if (tokenSet && expiresAt - EXPIRY_MARGIN_MS > Date.now()) return tokenSet.access_token;
  return legacyAccessToken();
}

export function getVOSRefreshToken(): string | null {
  return tokenSet?.refresh_token ?? null;
}

export async function getVOSAccessToken(): Promise<string | null> {
  if (tokenSet && expiresAt - EXPIRY_MARGIN_MS > Date.now()) return tokenSet.access_token;
  const api = await waitForBridge();
  if (!api) return legacyAccessToken();
  if (!pending) {
    pending = acquire(api).finally(() => {
      pending = null;
    });
  }
  return pending;
}

export async function ensureVOSSession(): Promise<void> {
  if (tokenSet && expiresAt - EXPIRY_MARGIN_MS > Date.now()) return;
  await getVOSAccessToken();
}

export function clearVOSAuthCache(): void {
  tokenSet = null;
  expiresAt = 0;
}

export function withVosToken(url: string): string {
  const token = getCachedVOSAccessToken();
  if (!token || !isAppApiPath(url)) return url;
  if (/[?&](?:token|access_token)=/.test(url)) return url;
  return url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(token);
}
