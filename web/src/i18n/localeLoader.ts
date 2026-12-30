import type { Locale } from './locale';

let inflight: Promise<unknown> | undefined;

export function isExtraLocale(locale: Locale): boolean {
  return locale === 'zh-TW' || locale === 'fr-FR' || locale === 'ru-RU';
}

export function ensureLocaleDictionary(locale: Locale): Promise<boolean> {
  if (!isExtraLocale(locale)) return Promise.resolve(false);
  inflight ??= import('./extra.ts');
  return (inflight as Promise<typeof import('./extra.ts')>)
    .then(m => m.loadLocaleDictionary(locale))
    .then(() => true)
    .catch(error => {
      inflight = undefined;
      throw error;
    });
}
