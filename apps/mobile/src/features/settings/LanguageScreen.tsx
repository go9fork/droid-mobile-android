import { useTranslation } from 'react-i18next';
import { Select } from '../../components/Select';
import { changeAppLanguage, SUPPORTED_LANGUAGES } from '../../i18n/init';
import type { AppLanguage } from '../../i18n/init';
import { SettingsSubHeader } from './SettingsSubHeader';

const LANGUAGE_LABEL_KEYS: Record<AppLanguage, string> = {
  en: 'language.english',
  ro: 'language.romanian',
  'zh-CN': 'language.chinese',
};

/**
 * Settings > Language chooser. Switching is instant (react-i18next re-renders
 * every screen, no reload) and persists in localStorage (non-secret setting).
 */
export function LanguageScreen() {
  const { t, i18n } = useTranslation();
  const current: AppLanguage = i18n.language.startsWith('ro')
    ? 'ro'
    : i18n.language.startsWith('zh')
      ? 'zh-CN'
      : 'en';

  return (
    <section className="screen" data-testid="language-screen" aria-labelledby="language-title">
      <SettingsSubHeader title={t('settings.language')} />
      <div className="field">
        <Select
          testId="settings-language-select"
          label={t('settings.language')}
          value={current}
          options={SUPPORTED_LANGUAGES.map((language) => ({
            value: language,
            label: t(LANGUAGE_LABEL_KEYS[language]),
          }))}
          onChange={(language) => {
            void changeAppLanguage(language as AppLanguage);
          }}
        />
        <p className="field__description">{t('settings.languageDescription')}</p>
      </div>
    </section>
  );
}
