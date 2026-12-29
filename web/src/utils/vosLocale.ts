import type { Locale } from '../i18n/locale';

interface VosLocaleBridge {
  getState?: () => Promise<unknown>;
  broadcast?: {
    on?: (event: 'locale-change', handler: (state: unknown) => void) => (() => void) | void;
  };
}

const ROOT_KEYS = ['preferences-locale', 'app-locale'];
const SUFFIXES = ['-preferences-locale', '-app-locale'];
const BCP47_RE = /^[a-z]{2,3}(?:[-_][a-z0-9]{2,8})*$/i;
const LOCALE_FIELDS = ['locale', 'lang', 'language'] as const;
const WRAPPER_FIELDS = ['value', 'data', 'state', 'preferences', 'app'] as const;

let bridgeLocale: Locale | null = null;
let bridgeActive = false;

function pickLocaleString(raw: unknown, depth = 0): string | null {
  if (depth > 4 || raw == null) return null;
  if (typeof raw === 'string') return BCP47_RE.test(raw.trim()) ? raw : null;
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const hit = pickLocaleString(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  if (typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  for (const field of LOCALE_FIELDS) {
    for (const key of Object.keys(record)) {
      if (key.toLowerCase() !== field) continue;
      const hit = pickLocaleString(record[key], depth + 1);
      if (hit) return hit;
    }
  }
  for (const wrapper of WRAPPER_FIELDS) {
    const hit = pickLocaleString(record[wrapper], depth + 1);
    if (hit) return hit;
  }
  return null;
}

export function normalizeVosLocale(value: unknown): Locale | null {
  const raw = typeof value === 'string' ? value : pickLocaleString(value);
  if (!raw) return null;
  const tag = raw.trim().replace(/_/g, '-').toLowerCase();
  if (!BCP47_RE.test(tag)) return null;
  if (tag.startsWith('zh')) return 'zh-CN';
  if (tag.startsWith('en')) return 'en-US';
  if (tag.startsWith('ja')) return 'ja-JP';
  if (tag.startsWith('ko')) return 'ko-KR';
  return null;
}

function parseStored(raw: string | null): Locale | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let decoded: unknown = trimmed;
  try {
    decoded = JSON.parse(trimmed);
  } catch {
    // fail-open: plain strings such as zh-CN are not JSON.
  }
  return normalizeVosLocale(decoded);
}

// Reads VOS portal keys (not OpenTV-prefixed keys); raw Storage access is intentional.
export function readStoredVosLocale(storage?: Storage | null): Locale | null {
  if (storage === undefined && typeof window === 'undefined') return null;
  let target: Storage | null | undefined = storage;
  if (target === undefined) {
    try {
      target = window.localStorage;
    } catch {
      // fail-open: localStorage can be blocked inside the portal iframe.
      return null;
    }
  }
  if (!target) return null;
  let keys: string[] = [];
  try {
    keys = Array.from({ length: target.length }, (_, i) => target!.key(i)).filter(
      (key): key is string => typeof key === 'string' &&
        (ROOT_KEYS.includes(key.toLowerCase()) || SUFFIXES.some(s => key.toLowerCase().endsWith(s))),
    );
  } catch {
    // fail-open: portal storage may deny key enumeration.
    return null;
  }
  keys.sort((a, b) => {
    const rankB = ROOT_KEYS.includes(b.toLowerCase()) ? 1 : 0;
    const rankA = ROOT_KEYS.includes(a.toLowerCase()) ? 1 : 0;
    return rankB !== rankA ? rankB - rankA : b.localeCompare(a, undefined, { numeric: true });
  });
  for (const key of keys) {
    try {
      const locale = parseStored(target.getItem(key));
      if (locale) return locale;
    } catch {
      // fail-open: try the next candidate key if one entry is unreadable.
    }
  }
  return null;
}

export function currentVosLocale(): Locale | null {
  return bridgeLocale ?? readStoredVosLocale();
}

function localeBridge(): VosLocaleBridge | null {
  if (typeof window === 'undefined') return null;
  const platform = window.vos_platform as unknown as VosLocaleBridge | undefined;
  if (!platform || (typeof platform.getState !== 'function' && typeof platform.broadcast?.on !== 'function')) {
    return null;
  }
  return platform;
}

/**
 * Follows VOS locale: bridge broadcast + snapshot first, portal localStorage
 * and focus/storage events as fallback for older portals. Never resets to a
 * guessed locale when the platform emits an unsupported tag.
 */
export function watchVosLocale(onChange: (locale: Locale) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let disposed = false;
  let attached = false;
  let revision = 0;
  let stopBroadcast: (() => void) | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  const startedAt = Date.now();

  const publish = (locale: Locale | null) => {
    if (!disposed && locale) onChange(locale);
  };

  const attach = (bridge: VosLocaleBridge): boolean => {
    if (attached || disposed) return attached;
    attached = true;
    bridgeActive = true;
    try {
      const stop = bridge.broadcast?.on?.('locale-change', (state) => {
        revision += 1;
        const locale = normalizeVosLocale(state);
        if (locale) {
          bridgeLocale = locale;
          publish(locale);
        }
      });
      stopBroadcast = typeof stop === 'function' ? stop : undefined;
    } catch {
      // fail-open: snapshot still works when a minimal bridge omits event subscription.
    }
    const snapshotRevision = revision;
    void bridge.getState?.().then((state) => {
      if (disposed || revision !== snapshotRevision) return;
      const locale = normalizeVosLocale(state);
      if (locale) {
        bridgeLocale = locale;
        publish(locale);
      }
    }).catch(() => {
      // fail-open: storage fallback takes over when snapshot read fails.
      bridgeActive = false;
    });
    return true;
  };

  const readFallback = () => {
    if (bridgeActive) return;
    publish(readStoredVosLocale());
  };

  const initialBridge = localeBridge();
  if (initialBridge) attach(initialBridge);
  if (!attached && window.parent !== window) {
    timer = setInterval(() => {
      const bridge = localeBridge();
      if (bridge && attach(bridge)) {
        if (timer) clearInterval(timer);
        timer = undefined;
      } else if (Date.now() - startedAt > 10_000) {
        if (timer) clearInterval(timer);
        timer = undefined;
      }
    }, 50);
  }
  if (!attached) readFallback();

  window.addEventListener('storage', readFallback);
  window.addEventListener('focus', readFallback);
  return () => {
    disposed = true;
    bridgeActive = false;
    if (timer) clearInterval(timer);
    window.removeEventListener('storage', readFallback);
    window.removeEventListener('focus', readFallback);
    try {
      stopBroadcast?.();
    } catch {
      // fail-open: cleanup of a disposed host bridge must not throw.
    }
  };
}
