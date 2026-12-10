import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  DaemonConnection,
  ModelSummary,
  SessionHandle,
  SessionSettingsSnapshot,
  SettingsPatch,
} from '@droidmobile/daemon-client';
import { AppProviders } from '../../test/render-app';
import { useConnectionStore } from '../../stores/connection';
import { SessionModelSheet } from './SessionModelSheet';

const MODELS: ModelSummary[] = [
  {
    id: 'gpt-5',
    displayName: 'GPT-5',
    provider: 'openai',
    supportedReasoningEfforts: ['low', 'medium', 'high'],
    defaultReasoningEffort: 'medium',
  },
  {
    id: 'claude-x',
    displayName: 'Claude X',
    provider: 'anthropic',
    supportedReasoningEfforts: ['off', 'max'],
    defaultReasoningEffort: 'off',
  },
];

function setup(applySettings?: (patch: SettingsPatch) => Promise<void>) {
  const snapshot = {
    modelId: 'gpt-5',
    reasoningEffort: 'high',
  } as SessionSettingsSnapshot;
  const apply = vi.fn(applySettings ?? (async () => undefined));
  const handle = {
    applySettings: apply,
  } as unknown as SessionHandle;
  const connection = { listModels: vi.fn(async () => MODELS) } as unknown as DaemonConnection;
  useConnectionStore.setState({ connection, status: 'ready', readyEpoch: 1 });
  const onClose = vi.fn();
  const onOpenSettings = vi.fn();
  const refresh = vi.fn();

  render(
    <AppProviders>
      <SessionModelSheet
        open
        onClose={onClose}
        handle={handle}
        snapshot={snapshot}
        refresh={refresh}
        onOpenSettings={onOpenSettings}
      />
    </AppProviders>,
  );

  return { apply, onClose, onOpenSettings, refresh };
}

afterEach(() => {
  useConnectionStore.setState({ connection: null, status: 'offline', readyEpoch: 0 });
});

describe('SessionModelSheet', () => {
  it('switches model in one tap with an effort the new model supports', async () => {
    const { apply, onClose, refresh } = setup();
    const user = userEvent.setup();

    await user.click(await screen.findByTestId('session-model-option-claude-x'));

    await waitFor(() =>
      expect(apply).toHaveBeenCalledWith({ modelId: 'claude-x', reasoningEffort: 'off' }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(refresh).toHaveBeenCalled();
  });

  it('stays open and reports a rejected switch', async () => {
    const { onClose } = setup(async () => {
      throw new Error('offline');
    });
    const user = userEvent.setup();

    await user.click(await screen.findByTestId('session-model-option-claude-x'));

    expect(await screen.findByTestId('session-model-error')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('opens the full settings sheet from the model list', async () => {
    const { onOpenSettings, onClose } = setup();
    const user = userEvent.setup();

    await user.click(await screen.findByTestId('session-model-settings'));

    expect(onClose).toHaveBeenCalled();
    expect(onOpenSettings).toHaveBeenCalled();
  });
});
