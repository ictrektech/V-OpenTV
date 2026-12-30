import { creationFailure } from './creation-failure.ts';
import { registerExtraTranslations } from './index.ts';
import { projectListCopy } from './project-list.ts';

export type ExtraLocale = 'zh-TW' | 'fr-FR' | 'ru-RU';

const loaded = new Set<string>();

export async function loadLocaleDictionary(locale: string): Promise<void> {
  if (loaded.has(locale)) return;
  let dict: unknown;
  if (locale === 'zh-TW') {
    const { zhTw } = await import('./zh-tw.ts');
    await import('./fallback-zh-tw.ts');
    dict = { ...zhTw, creationFailure: creationFailure['zh-TW'], projectList: projectListCopy['zh-TW'] } as unknown;
  } else if (locale === 'fr-FR') {
    const { fr } = await import('./fr.ts');
    await import('./fallback-fr.ts');
    dict = { ...fr, creationFailure: creationFailure['fr-FR'], projectList: projectListCopy['fr-FR'] } as unknown;
  } else if (locale === 'ru-RU') {
    const { ru } = await import('./ru.ts');
    await import('./fallback-ru.ts');
    dict = { ...ru, creationFailure: creationFailure['ru-RU'], projectList: projectListCopy['ru-RU'] } as unknown;
  } else {
    return;
  }
  registerExtraTranslations({ [locale]: dict });
  loaded.add(locale);
}

export async function loadAllExtraDictionaries(): Promise<void> {
  await Promise.all([
    loadLocaleDictionary('zh-TW'),
    loadLocaleDictionary('fr-FR'),
    loadLocaleDictionary('ru-RU'),
  ]);
}
