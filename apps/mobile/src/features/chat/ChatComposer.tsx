import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ChangeEvent, CSSProperties, FormEvent, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { SlashCommand, TokenUsage, UserAttachment } from '@droidmobile/daemon-client';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ContextIcon,
  SparkleIcon,
  StopIcon,
} from '../../components/icons';
import { ATTACH_ACCEPT, readAttachment } from './attachments';
import type { AttachmentRejection } from './attachments';
import { AttachmentThumb } from './AttachmentThumb';
import { QueuedMessages } from './QueuedMessages';
import { SlashPopup } from './SlashPopup';
import { UsageChip } from './UsageChip';
import { useSlashAutocomplete } from './useSlashAutocomplete';
import type { QueuedMessage } from '../../stores/sessionView';

interface ChatComposerProps {
  turnActive: boolean;
  workingState: string;
  disabled: boolean;
  /** Stop lives in the open request dialog, which covers the composer. */
  stopInDialog?: boolean;
  /** Queued text the daemon dropped; appended to the draft once per `nonce`. */
  restored?: { text: string; attachments?: readonly UserAttachment[]; nonce: number };
  /** Called once the restored draft is in the composer, so it is never applied twice. */
  onRestoredConsumed?(nonce: number): void;
  queued?: readonly QueuedMessage[];
  onCancelQueued?(requestId: string): void;
  /** Reads the custom slash commands for this session; without it typing / is plain text. */
  loadCommands?: () => Promise<readonly SlashCommand[]>;
  /** Latest input/output token totals, kept beside the composer so they cannot scroll away. */
  usage?: TokenUsage;
  /** Current model shown in the persistent composer pill. */
  modelId?: string;
  modelDisabled?: boolean;
  onOpenModel?(): void;
  /** Context-window percentage shown in the persistent composer ring. */
  contextPercent?: number;
  contextDisabled?: boolean;
  onOpenContext?(): void;
  /** The transcript is scrolled away from its newest rows. */
  jumpVisible?: boolean;
  onJumpToLatest?(): void;
  onSend(text: string, attachments: UserAttachment[]): void;
  onInterrupt(): void;
}

export const WAITING_STATE = 'waiting_for_tool_confirmation';
const KNOWN_STATES = ['thinking', 'streaming_assistant_message', 'executing_tool', WAITING_STATE];
/** The input starts at one line and scrolls internally after this many. */
const MAX_INPUT_LINES = 6;
const MIN_INPUT_HEIGHT_PX = 44;
/** Keeps the composer usable above the keyboard on short landscape screens. */
const MAX_INPUT_VIEWPORT_SHARE = 0.36;

/**
 * Grows the textarea from one line up to `MAX_INPUT_LINES`, then lets it scroll.
 * The measurement runs before paint, so a keystroke never flashes the old size.
 */
function useAutoGrowTextarea(input: RefObject<HTMLTextAreaElement | null>, value: string) {
  const resize = useCallback(() => {
    const element = input.current;
    if (!element) return;
    element.style.height = '0px';
    const style = window.getComputedStyle(element);
    const fontSize = Number.parseFloat(style.fontSize);
    const lineHeight =
      Number.parseFloat(style.lineHeight) || (Number.isFinite(fontSize) ? fontSize * 1.45 : 23);
    const padding =
      (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.paddingBottom) || 0);
    const border =
      (Number.parseFloat(style.borderTopWidth) || 0) +
      (Number.parseFloat(style.borderBottomWidth) || 0);
    const minHeight = Math.max(MIN_INPUT_HEIGHT_PX, lineHeight + padding + border);
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const maxHeight = Math.max(
      minHeight,
      Math.min(
        lineHeight * MAX_INPUT_LINES + padding + border,
        viewportHeight * MAX_INPUT_VIEWPORT_SHARE,
      ),
    );
    const contentHeight = element.scrollHeight + border;
    const nextHeight = Math.min(Math.max(contentHeight, minHeight), maxHeight);
    element.style.height = `${nextHeight}px`;
    element.style.overflowY = contentHeight > maxHeight + 0.5 ? 'auto' : 'hidden';
  }, [input]);

  useLayoutEffect(resize, [resize, value]);

  useEffect(() => {
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, [resize]);
}

export function ChatComposer({
  turnActive,
  workingState,
  disabled,
  stopInDialog = false,
  restored,
  onRestoredConsumed,
  queued = [],
  onCancelQueued,
  loadCommands,
  usage,
  modelId,
  modelDisabled = false,
  onOpenModel,
  contextPercent,
  contextDisabled = false,
  onOpenContext,
  jumpVisible = false,
  onJumpToLatest,
  onSend,
  onInterrupt,
}: ChatComposerProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<UserAttachment[]>([]);
  const [rejections, setRejections] = useState<AttachmentRejection[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useAutoGrowTextarea(input, text);
  const slash = useSlashAutocomplete({
    draft: text,
    loadCommands,
    onPick: (next) => {
      setText(next);
      input.current?.focus();
    },
  });
  // Files are read asynchronously; counting what is already queued keeps the limit exact.
  const attachedCount = useRef(0);
  // Send waits for in-flight reads so a late completion can never miss its turn or land in the next draft.
  const [reading, setReading] = useState(0);
  const canSend = !disabled && !stopInDialog && reading === 0 && text.trim() !== '';
  const showWorking = turnActive || workingState === WAITING_STATE;
  const modelLabel = modelId ?? t('session.modelUnknown');
  const ringPercent =
    contextPercent === undefined ? undefined : Math.min(100, Math.max(0, contextPercent));

  useEffect(() => {
    if (!restored) return;
    setText((current) => (current === '' ? restored.text : `${current}\n${restored.text}`));
    const returned = restored.attachments ?? [];
    if (returned.length > 0) {
      attachedCount.current += returned.length;
      setAttachments((current) => [...current, ...returned]);
    }
    onRestoredConsumed?.(restored.nonce);
    // Only a new restore event may touch the draft, not later renders with the same event.
  }, [restored?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  const indicator = KNOWN_STATES.includes(workingState) ? workingState : 'thinking';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSend) return;
    onSend(text, attachments);
    setText('');
    setAttachments([]);
    setRejections([]);
    attachedCount.current = 0;
  };

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    // Clearing lets the same file be picked again after it was removed.
    event.target.value = '';
    const accepted: UserAttachment[] = [];
    const rejected: AttachmentRejection[] = [];
    setReading((count) => count + 1);
    try {
      for (const file of files) {
        const result = await readAttachment(file, attachedCount.current);
        if ('attachment' in result) {
          accepted.push(result.attachment);
          attachedCount.current += 1;
        } else {
          rejected.push(result.rejection);
        }
      }
      setRejections(rejected);
      if (accepted.length > 0) setAttachments((current) => [...current, ...accepted]);
    } finally {
      setReading((count) => count - 1);
    }
  };

  const remove = (index: number) => {
    attachedCount.current -= 1;
    setAttachments((current) => current.filter((_, i) => i !== index));
  };

  return (
    <form className="chat-composer" onSubmit={submit}>
      {jumpVisible && onJumpToLatest ? (
        <div className="chat-composer__jump">
          <button
            type="button"
            className="btn btn--primary chat-composer__jump-button"
            data-testid="chat-jump-latest"
            aria-label={t('session.jumpToLatest')}
            onClick={onJumpToLatest}
          >
            <ArrowDownIcon />
          </button>
        </div>
      ) : null}
      {showWorking || usage ? (
        <div className="chat-composer__status">
          {showWorking ? (
            <p
              className="chat-composer__working"
              role="status"
              data-testid="chat-working"
              data-state={indicator}
            >
              {t(`chat.working.${indicator}`)}
            </p>
          ) : null}
          <UsageChip usage={usage} />
        </div>
      ) : null}
      <QueuedMessages messages={queued} onCancel={(requestId) => onCancelQueued?.(requestId)} />
      {rejections.length > 0 ? (
        <ul className="chat-composer__rejections" role="alert" data-testid="chat-attach-error">
          {rejections.map((rejection, index) => (
            <li key={`${rejection.name}:${index}`}>
              {t(`chat.attach.reject.${rejection.reason}`, { ...rejection })}
            </li>
          ))}
        </ul>
      ) : null}
      {attachments.length > 0 ? (
        <ul className="chat-composer__attachments" data-testid="chat-attachments">
          {attachments.map((attachment, index) => (
            <li key={index} className="attachment" data-testid={`chat-attachment-${index}`}>
              <AttachmentThumb attachment={attachment} />
              <button
                type="button"
                className="attachment__remove"
                data-testid={`chat-attachment-remove-${index}`}
                aria-label={t('chat.attach.remove', {
                  name: attachment.kind === 'file' ? attachment.name : t('chat.attach.image'),
                })}
                onClick={() => remove(index)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {slash.open ? (
        <SlashPopup
          state={slash.state}
          matches={slash.matches}
          active={slash.active}
          onPick={slash.pick}
        />
      ) : null}
      <input
        ref={picker}
        type="file"
        hidden
        multiple
        accept={ATTACH_ACCEPT}
        data-testid="chat-attach-input"
        onChange={(event) => void pick(event)}
      />
      <div className="chat-composer__surface">
        <textarea
          ref={input}
          className="field__control chat-composer__input"
          data-testid="chat-input"
          aria-label={t('chat.inputLabel')}
          placeholder={t('chat.inputPlaceholder')}
          rows={1}
          value={text}
          disabled={disabled}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (slash.onKeyDown(event)) event.preventDefault();
          }}
        />
        <div className="chat-composer__toolbar">
          <button
            type="button"
            className="chat-composer__action"
            data-testid="chat-attach"
            aria-label={t('chat.attach.label')}
            disabled={disabled}
            onClick={() => picker.current?.click()}
          >
            <span className="chat-composer__attach-mark" aria-hidden="true">
              +
            </span>
          </button>
          {onOpenModel ? (
            <button
              type="button"
              className="chat-composer__action chat-composer__model"
              data-testid="session-model-open"
              aria-label={t('session.modelButton', { model: modelLabel })}
              disabled={modelDisabled}
              onClick={onOpenModel}
            >
              <SparkleIcon width="18" height="18" />
              <span className="chat-composer__model-name">{modelLabel}</span>
              <ChevronDownIcon className="chat-composer__chevron" width="16" height="16" />
            </button>
          ) : (
            <span className="chat-composer__spacer" />
          )}
          {onOpenContext ? (
            <button
              type="button"
              className="chat-composer__action chat-composer__context"
              data-testid="session-context-open"
              data-over={
                contextPercent !== undefined && contextPercent >= 90 ? 'true' : undefined
              }
              aria-label={
                contextPercent === undefined
                  ? t('session.context.open')
                  : t('session.context.openWithPercent', { percent: contextPercent })
              }
              disabled={contextDisabled}
              onClick={onOpenContext}
            >
              {ringPercent === undefined ? (
                <ContextIcon width="18" height="18" />
              ) : (
                <>
                  <span
                    className="context-ring"
                    aria-hidden="true"
                    style={{ '--context-value': ringPercent } as CSSProperties}
                  />
                  <span data-testid="session-context-percent">{contextPercent}%</span>
                </>
              )}
            </button>
          ) : null}
          {turnActive && !stopInDialog ? (
            <button
              type="button"
              className="chat-composer__action chat-composer__stop"
              data-testid="chat-interrupt"
              aria-label={t('chat.interrupt')}
              onClick={onInterrupt}
            >
              <StopIcon width="18" height="18" />
            </button>
          ) : null}
          <button
            type="submit"
            className="chat-composer__send"
            data-testid="chat-send"
            aria-label={t('chat.send')}
            disabled={!canSend}
          >
            <ArrowUpIcon width="20" height="20" />
          </button>
        </div>
      </div>
    </form>
  );
}
