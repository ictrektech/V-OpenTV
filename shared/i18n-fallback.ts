const overlays = new Map<string, Record<string, unknown>>();

export function registerLocaleFallback(locale: string, entries: Record<string, unknown>): void {
  const current = overlays.get(locale) ?? {};
  overlays.set(locale, { ...current, ...entries });
}

/**
 * Returns the given locale dictionary with the same own keys for iteration, while
 * property reads for locales without an override fall back to `en-US`. Lazy locale
 * bundles can register translations for an existing map through `id` without adding
 * them to the eager entry chunk.
 */
export function withLocaleFallback<V>(map: Record<string, V> & { 'en-US': V }, id?: string): Record<string, V> {
  return new Proxy(map, {
    get(target, prop, receiver) {
      if (typeof prop === 'string') {
        if (id) {
          const overlay = overlays.get(prop);
          if (overlay && Object.hasOwn(overlay, id)) return overlay[id] as V;
        }
        if (!(prop in target)) return target['en-US'];
      }
      return Reflect.get(target, prop, receiver);
    },
    has(target, prop) {
      if (typeof prop === 'string' && id) {
        const overlay = overlays.get(prop);
        if (overlay && Object.hasOwn(overlay, id)) return true;
      }
      return prop in target;
    },
  });
}
