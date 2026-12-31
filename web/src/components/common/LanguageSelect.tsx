import { languageNames, locales, systemLanguageLabel, vosLanguageLabel, type LanguagePreference } from '../../i18n/locale';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../store/useI18n';
import { appBasePath } from '../../utils/basePath';
import { isVosLocaleContext } from '../../utils/vosLocale';
import { SelectDropdown } from './SelectDropdown';

const languages = locales.map(value => ({ value, label: languageNames[value] }));

export function LanguageSelect({ compact = false, onChange }: { compact?: boolean; onChange?: (value: LanguagePreference) => void }) {
  const choice = useAppStore(s => s.languagePreference);
  const locale = useAppStore(s => s.locale);
  const setLocale = useAppStore(s => s.setLocale);
  const t = useI18n();
  const vosMode = appBasePath !== '' || isVosLocaleContext();
  return (
    <SelectDropdown
      size="sm"
      placement="bottom-end"
      variant={compact ? 'ghost' : 'secondary'}
      style={compact ? undefined : { minWidth: 170 }}
      ariaLabel={t.app.language}
      testId={compact ? 'locale-toggle-btn' : 'settings-language-select'}
      value={choice}
      onValueChange={value => {
        const preference = value as LanguagePreference;
        setLocale(preference);
        onChange?.(preference);
      }}
      options={[{ value: 'system', label: vosMode ? vosLanguageLabel[locale] : systemLanguageLabel[locale] }, ...languages]}
    />
  );
}
