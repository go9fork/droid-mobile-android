import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDownIcon } from './icons';
import { Sheet } from './Sheet';

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
}

interface SelectProps<T extends string | number> {
  /** Test id of the opener; the option list is `${testId}-menu` and each option `${testId}-option-${value}`. */
  testId: string;
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
}

/**
 * Themed replacement for a native `<select>`. The native Android picker is
 * drawn by the system theme and can end up as black text on a dark background,
 * so options open in the app's own bottom sheet and radio-style list instead.
 */
export function Select<T extends string | number>({
  testId,
  label,
  value,
  options,
  onChange,
  disabled = false,
}: SelectProps<T>) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const labelId = `${testId}-label`;

  return (
    <div className="field">
      <span className="field__label" id={labelId}>
        {label}
      </span>
      <button
        type="button"
        className="field__control select-field__button"
        data-testid={testId}
        data-value={String(value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${labelId} ${testId}-value`}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <span className="select-field__value" id={`${testId}-value`}>
          {selected?.label ?? String(value)}
        </span>
        <ChevronDownIcon className="select-field__chevron" />
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        testId={`${testId}-menu`}
      >
        {options.length === 0 ? (
          <p className="field__description">{t('common.noOptions')}</p>
        ) : (
          <div className="select-menu" role="listbox" aria-label={label}>
            {options.map((option) => {
              const active = option.value === value;
              return (
                <button
                  key={String(option.value)}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className="select-menu__option"
                  data-testid={`${testId}-option-${String(option.value)}`}
                  onClick={() => {
                    setOpen(false);
                    if (!active) onChange(option.value);
                  }}
                >
                  <span className="select-menu__label">{option.label}</span>
                  <span className="select-menu__radio" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
      </Sheet>
    </div>
  );
}
