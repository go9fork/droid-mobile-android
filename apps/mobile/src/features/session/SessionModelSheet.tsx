import { useTranslation } from 'react-i18next';
import type {
  ModelSummary,
  SessionHandle,
  SessionSettingsSnapshot,
} from '@droidmobile/daemon-client';
import { SettingsIcon } from '../../components/icons';
import { Sheet } from '../../components/Sheet';
import { useConnectionStore } from '../../stores/connection';
import { ModelList } from './ModelPicker';
import { modelChange } from './settingsLogic';
import { useApplySettings, useModels } from './useSessionSettings';

interface SessionModelSheetProps {
  open: boolean;
  onClose: () => void;
  handle: SessionHandle | undefined;
  snapshot: SessionSettingsSnapshot | undefined;
  /** Re-reads the handle after the daemon accepted a change. */
  refresh: () => void;
  onOpenSettings: () => void;
}

/**
 * A one-step model switcher for the persistent composer pill. The full settings
 * sheet (reasoning, autonomy, mode) stays one tap away at the bottom.
 */
export function SessionModelSheet({
  open,
  onClose,
  handle,
  snapshot,
  refresh,
  onOpenSettings,
}: SessionModelSheetProps) {
  const { t } = useTranslation();
  const connection = useConnectionStore((state) => state.connection);
  const { state: models, reload } = useModels(connection, open);
  const { pending, failed, apply } = useApplySettings(handle, refresh, open);

  const modelId = pending.modelId ?? snapshot?.modelId;
  const effort = pending.reasoningEffort ?? snapshot?.reasoningEffort;
  const saving = pending.modelId !== undefined;
  const unavailable = !handle || !snapshot;

  const choose = (model: ModelSummary) => {
    void apply(modelChange(model, effort, false)).then((applied) => {
      if (applied) onClose();
    });
  };

  return (
    <Sheet open={open} onClose={onClose} title={t('session.settings.model')} testId="session-model">
      <div className="session-settings">
        {saving ? (
          <p role="status" data-testid="session-model-saving">
            {t('session.settings.saving')}
          </p>
        ) : null}
        {failed ? (
          <p role="alert" className="session-settings__error" data-testid="session-model-error">
            {t('session.settings.failed')}
          </p>
        ) : null}
        <button
          type="button"
          className="btn btn--secondary session-model__settings"
          data-testid="session-model-settings"
          disabled={!handle}
          onClick={() => {
            onClose();
            onOpenSettings();
          }}
        >
          <SettingsIcon width="20" height="20" />
          {t('session.settings.all')}
        </button>
        <ModelList
          testId="session-model"
          value={modelId}
          models={models}
          onRetry={reload}
          onSelect={choose}
          disabled={saving || unavailable}
        />
      </div>
    </Sheet>
  );
}
