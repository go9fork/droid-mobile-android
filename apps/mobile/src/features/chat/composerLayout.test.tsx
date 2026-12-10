import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { TokenUsage } from '@droidmobile/daemon-client';
import { AppProviders } from '../../test/render-app';
import { ChatComposer } from './ChatComposer';

const USAGE = {
  inputTokens: 1_234,
  outputTokens: 567,
  cacheCreationTokens: 0,
  cacheReadTokens: 0,
  thinkingTokens: 0,
} as unknown as TokenUsage;

const originalScrollHeight = Object.getOwnPropertyDescriptor(
  HTMLTextAreaElement.prototype,
  'scrollHeight',
);

beforeEach(() => {
  // jsdom has no layout; give the textarea a deterministic one-line height.
  Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
    configurable: true,
    get(this: HTMLTextAreaElement) {
      return this.value.split('\n').length * 23;
    },
  });
});

afterEach(() => {
  if (originalScrollHeight) {
    Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', originalScrollHeight);
  } else {
    Reflect.deleteProperty(HTMLTextAreaElement.prototype, 'scrollHeight');
  }
});

function renderComposer() {
  render(
    <AppProviders>
      <ChatComposer
        turnActive={false}
        workingState="idle"
        disabled={false}
        usage={USAGE}
        modelId="model-x"
        onOpenModel={() => undefined}
        contextPercent={42}
        onOpenContext={() => undefined}
        onSend={() => undefined}
        onInterrupt={() => undefined}
      />
    </AppProviders>,
  );
  return screen.getByTestId('chat-input') as HTMLTextAreaElement;
}

describe('composer layout', () => {
  it('grows from one line to six and then scrolls, shrinking again on clear', () => {
    const input = renderComposer();
    expect(input.style.height).toBe('44px');
    expect(input.style.overflowY).toBe('hidden');

    fireEvent.change(input, { target: { value: '1\n2\n3' } });
    expect(input.style.height).toBe('69px');
    expect(input.style.overflowY).toBe('hidden');

    fireEvent.change(input, { target: { value: '1\n2\n3\n4\n5\n6\n7\n8\n9\n10' } });
    expect(input.style.height).toBe('138px');
    expect(input.style.overflowY).toBe('auto');

    fireEvent.change(input, { target: { value: 'one line' } });
    expect(input.style.height).toBe('44px');
    expect(input.style.overflowY).toBe('hidden');
  });

  it('keeps the model, context ring and token totals beside the composer', () => {
    renderComposer();
    expect(screen.getByTestId('session-model-open')).toHaveTextContent('model-x');
    expect(screen.getByTestId('session-context-percent')).toHaveTextContent('42%');
    expect(screen.getByTestId('session-usage')).toHaveTextContent('Tokens: 1,234 in, 567 out');
  });
});
