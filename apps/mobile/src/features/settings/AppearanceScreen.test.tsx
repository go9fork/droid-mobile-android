import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { stubMatchMedia } from '../../test/match-media';
import { renderAppAt } from '../../test/render-app';
import { chooseOption } from '../../test/chooseOption';

describe('AppearanceScreen', () => {
  afterEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
    delete document.documentElement.dataset.themePref;
    delete document.documentElement.dataset.fontSize;
  });

  it('applies the dark palette immediately when Dark is selected, without reload', async () => {
    const user = userEvent.setup();
    renderAppAt('/settings/appearance');
    const select = screen.getByTestId('settings-theme-select');
    expect(select).toHaveAttribute('data-value', 'system');
    await chooseOption(user, 'settings-theme-select', 'dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('droidm.theme')).toBe('dark');
    await chooseOption(user, 'settings-theme-select', 'light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('droidm.theme')).toBe('light');
  });

  it('follows prefers-color-scheme when System is selected', async () => {
    const restore = stubMatchMedia(true);
    try {
      const user = userEvent.setup();
      renderAppAt('/settings/appearance');
      await chooseOption(user, 'settings-theme-select', 'system');
      expect(document.documentElement.dataset.theme).toBe('dark');
    } finally {
      restore();
    }
  });

  it('offers every theme choice with localized labels', async () => {
    const user = userEvent.setup();
    renderAppAt('/settings/appearance');
    await user.click(screen.getByTestId('settings-theme-select'));
    expect(screen.getByTestId('settings-theme-select-option-light')).toHaveTextContent('Light');
    expect(screen.getByTestId('settings-theme-select-option-dark')).toHaveTextContent('Dark');
    expect(screen.getByTestId('settings-theme-select-option-system')).toHaveTextContent('System');
  });

  it('defaults to the large text preset and applies smaller presets immediately', async () => {
    const user = userEvent.setup();
    renderAppAt('/settings/appearance');
    expect(screen.getByRole('radio', { name: 'Large' })).toBeChecked();
    expect(document.documentElement.dataset.fontSize).toBe('large');

    await user.click(screen.getByTestId('settings-font-size-medium'));
    expect(document.documentElement.dataset.fontSize).toBe('medium');
    expect(window.localStorage.getItem('droidm.fontSize')).toBe('medium');
    expect(screen.getByRole('radio', { name: 'Medium' })).toBeChecked();

    await user.click(screen.getByTestId('settings-font-size-small'));
    expect(document.documentElement.dataset.fontSize).toBe('small');
    expect(window.localStorage.getItem('droidm.fontSize')).toBe('small');
    expect(screen.getByRole('radio', { name: 'Small' })).toBeChecked();
  });

  it('restores a persisted text size', () => {
    window.localStorage.setItem('droidm.fontSize', 'small');
    renderAppAt('/settings/appearance');
    expect(document.documentElement.dataset.fontSize).toBe('small');
    expect(screen.getByRole('radio', { name: 'Small' })).toBeChecked();
  });
});
