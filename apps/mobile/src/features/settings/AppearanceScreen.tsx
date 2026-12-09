import { useTranslation } from 'react-i18next';
import { Select } from '../../components/Select';
import { useTheme } from '../../theme/ThemeProvider';
import type { FontSizePreference, ThemePreference } from '../../theme/ThemeProvider';
import { SettingsSubHeader } from './SettingsSubHeader';

const THEME_OPTIONS: ThemePreference[] = ['light', 'dark', 'system'];

const FONT_SIZE_OPTIONS: readonly {
  value: FontSizePreference;
  labelKey: string;
}[] = [
  { value: 'small', labelKey: 'settings.fontSizeSmall' },
  { value: 'medium', labelKey: 'settings.fontSizeMedium' },
  { value: 'large', labelKey: 'settings.fontSizeLarge' },
];

/**
 * Settings > Appearance: light/dark/system theme and the three text-size
 * presets. Both apply immediately via ThemeProvider (CSS variables, no
 * reload) and persist in localStorage (non-secret settings).
 */
export function AppearanceScreen() {
  const { t } = useTranslation();
  const { preference, setPreference, fontSize, setFontSize } = useTheme();

  return (
    <section className="screen" data-testid="appearance-screen" aria-labelledby="appearance-title">
      <SettingsSubHeader title={t('settings.appearance')} />
      <div className="field">
        <Select
          testId="settings-theme-select"
          label={t('settings.theme')}
          value={preference}
          options={THEME_OPTIONS.map((option) => ({
            value: option,
            label: t(`settings.theme${option.charAt(0).toUpperCase()}${option.slice(1)}`),
          }))}
          onChange={(next) => setPreference(next)}
        />
        <p className="field__description">{t('settings.appearanceDescription')}</p>
      </div>
      <fieldset className="field font-size-field">
        <legend className="field__label">{t('settings.fontSize')}</legend>
        <div className="font-size-options">
          {FONT_SIZE_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="font-size-option"
              data-testid={`settings-font-size-${option.value}`}
            >
              <input
                type="radio"
                name="settings-font-size"
                value={option.value}
                checked={fontSize === option.value}
                onChange={() => setFontSize(option.value)}
              />
              <span
                className={`font-size-option__sample font-size-option__sample--${option.value}`}
                aria-hidden="true"
              />
              <span className="font-size-option__label">{t(option.labelKey)}</span>
            </label>
          ))}
        </div>
        <p className="field__description">{t('settings.fontSizeDescription')}</p>
      </fieldset>
    </section>
  );
}
