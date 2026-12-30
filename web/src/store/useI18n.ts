import { getTranslations, type TranslationDict } from '../i18n';
import { useAppStore } from './useAppStore';

export function useI18n(): TranslationDict {
  return useAppStore(s => getTranslations(s.locale));
}
