import type { AgentMessage } from '../../shared/types.ts';
import { parseUiLocale, type UiLocale } from '../../shared/ui-preferences.ts';
import legacy from './turn-language.json' with { type: 'json' };
import english from './turn-summary.en-US.json' with { type: 'json' };
import japanese from './turn-summary.ja-JP.json' with { type: 'json' };
import korean from './turn-summary.ko-KR.json' with { type: 'json' };
import chinese from './turn-summary.zh-CN.json' with { type: 'json' };
import traditionalChinese from './turn-summary.zh-TW.json' with { type: 'json' };
import french from './turn-summary.fr-FR.json' with { type: 'json' };
import russian from './turn-summary.ru-RU.json' with { type: 'json' };

export type TurnLocale = Exclude<UiLocale, 'system'>;

import { withLocaleFallback } from '../../shared/i18n-fallback.ts';
const translations = withLocaleFallback({
  'zh-CN': chinese, 'en-US': english, 'ja-JP': japanese, 'ko-KR': korean,
  'zh-TW': traditionalChinese, 'fr-FR': french, 'ru-RU': russian,
});
const names: Record<string, string> = { 'zh-CN': 'Chinese', 'zh-TW': 'Traditional Chinese', 'ja-JP': 'Japanese', 'ko-KR': 'Korean', 'en-US': 'English', 'fr-FR': 'French', 'ru-RU': 'Russian' };

export function concreteLocale(value: unknown) {
  const locale = parseUiLocale(value);
  return locale === 'system' ? undefined : locale;
}

// Older Studio clients submitted a translated sentence even for an empty composer.
export function attachmentOnly({ content, attachments }: Pick<AgentMessage, 'content' | 'attachments'>) {
  if (!attachments?.length) return false;
  const files = attachments.map(file => file.name);
  return !content.trim() || legacy.attachmentPrompts.some(({ text, separator }) =>
    content === text.replace('{files}', () => files.join(separator)));
}

export function turnLanguage(locale: TurnLocale) {
  const instruction = `By default, respond in ${names[locale]} (${locale}) and use it for plans, summaries and newly created content unless the user explicitly requests another language in their message.`;
  return { locale, instruction, copy: translations[locale] };
}
