/**
 * Returns the given locale dictionary with the same own keys for iteration, while
 * property reads for locales without an override fall back to `en-US`.
 */
export function withLocaleFallback<V>(map: Record<string, V> & { 'en-US': V }): Record<string, V> {
  return new Proxy(map, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && !(prop in target)) return target['en-US'];
      return Reflect.get(target, prop, receiver);
    },
  });
}
