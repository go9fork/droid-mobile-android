import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { renderAppAt } from '../../test/render-app';
import { chooseOption } from '../../test/chooseOption';
import i18next from '../../i18n/init';

describe('LanguageScreen', () => {
  afterEach(async () => {
    await i18next.changeLanguage('en');
    window.localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('switches to Romanian instantly, without reload, and persists', async () => {
    const user = userEvent.setup();
    renderAppAt('/settings/language');
    expect(screen.getByRole('heading', { name: 'Language' })).toBeInTheDocument();
    await chooseOption(user, 'settings-language-select', 'ro');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Limbă' })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem('droidm.lang')).toBe('ro');
    expect(document.documentElement.lang).toBe('ro');
    await waitFor(() => {
      expect(screen.getByTestId('settings-language-select')).toHaveAttribute('data-value', 'ro');
    });
  });

  it('switches to Simplified Chinese instantly, without reload, and persists', async () => {
    const user = userEvent.setup();
    renderAppAt('/settings/language');
    expect(screen.getByRole('heading', { name: 'Language' })).toBeInTheDocument();
    await chooseOption(user, 'settings-language-select', 'zh-CN');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '语言' })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem('droidm.lang')).toBe('zh-CN');
    expect(document.documentElement.lang).toBe('zh-CN');
    await waitFor(() => {
      expect(screen.getByTestId('settings-language-select')).toHaveAttribute(
        'data-value',
        'zh-CN',
      );
    });
  });

  it('switches back to English', async () => {
    const user = userEvent.setup();
    renderAppAt('/settings/language');
    await chooseOption(user, 'settings-language-select', 'ro');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Limbă' })).toBeInTheDocument();
    });
    await chooseOption(user, 'settings-language-select', 'en');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Language' })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem('droidm.lang')).toBe('en');
  });

  it('preselects the persisted language on mount', async () => {
    window.localStorage.setItem('droidm.lang', 'ro');
    await i18next.changeLanguage('ro');
    renderAppAt('/settings/language');
    expect(screen.getByTestId('settings-language-select')).toHaveAttribute('data-value', 'ro');
    expect(screen.getByRole('heading', { name: 'Limbă' })).toBeInTheDocument();
  });
});
