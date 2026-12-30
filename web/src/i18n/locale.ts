export const locales = ['zh-CN', 'zh-TW', 'en-US', 'ja-JP', 'ko-KR', 'fr-FR', 'ru-RU'] as const;
export type Locale = typeof locales[number];
export type LanguagePreference = Locale | 'system';

export function matchLanguage(tag?: string | null): Locale | undefined {
  const normalized = tag?.trim().toLowerCase().replaceAll('_', '-');
  if (!normalized) return undefined;
  if (normalized.startsWith('zh-hant') || normalized.startsWith('zh-tw') || normalized.startsWith('zh-hk') || normalized.startsWith('zh-mo')) {
    return 'zh-TW';
  }
  const base = normalized.split('-')[0];
  return locales.find(locale => locale.split('-')[0] === base);
}

let systemLocaleOverride: (() => Locale | null) | null = null;
export function setSystemLocaleOverride(provider: (() => Locale | null) | null): void {
  systemLocaleOverride = provider;
}

export function systemLocale(): Locale {
  const hosted = systemLocaleOverride?.();
  if (hosted) return hosted;
  if (typeof navigator === 'undefined') return 'en-US';
  for (const tag of [...(navigator.languages ?? []), navigator.language]) {
    const locale = matchLanguage(tag);
    if (locale) return locale;
  }
  return 'en-US';
}

export const languageNames: Record<Locale, string> = {
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  'en-US': 'English',
  'ja-JP': '日本語',
  'ko-KR': '한국어',
  'fr-FR': 'Français',
  'ru-RU': 'Русский',
};

export const systemLanguageLabel: Record<Locale, string> = {
  'zh-CN': '跟随系统',
  'zh-TW': '系統設定',
  'en-US': 'System',
  'ja-JP': 'システム設定',
  'ko-KR': '시스템 설정',
  'fr-FR': 'Système',
  'ru-RU': 'Система',
};

export const vosLanguageLabel: Record<Locale, string> = {
  'zh-CN': '跟随 VOS',
  'zh-TW': '跟隨 VOS',
  'en-US': 'Follow VOS',
  'ja-JP': 'VOS に従う',
  'ko-KR': 'VOS 따르기',
  'fr-FR': 'Suivre VOS',
  'ru-RU': 'Следовать языку VOS',
};
