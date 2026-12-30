import { languageNames, locales, systemLanguageLabel, vosLanguageLabel, type LanguagePreference } from '../../i18n/locale';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../store/useI18n';
import { appBasePath } from '../../utils/basePath';
import { SelectDropdown } from './SelectDropdown';

const languages = locales.map(value => ({ value, label: languageNames[value] }));

export function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const standalone = useAppStore(s => s.standalone);
  const choice = useAppStore(s => s.languagePreference);
  const locale = useAppStore(s => s.locale);
  const setLocale = useAppStore(s => s.setLocale);
  const t = useI18n();
  const vosMode = appBasePath !== '';
  return (
    <SelectDropdown
      size="sm"
      placement="bottom-end"
      variant={compact ? 'ghost' : 'secondary'}
      style={compact ? undefined : { minWidth: 170 }}
      ariaLabel={t.app.language}
      testId={compact ? 'locale-toggle-btn' : 'settings-language-select'}
      value={choice}
      onValueChange={value => setLocale(value as LanguagePreference)}
      options={standalone || vosMode
        ? [{ value: 'system', label: vosMode ? vosLanguageLabel[locale] : systemLanguageLabel[locale] }, ...languages]
        : languages}
    />
  );
}
