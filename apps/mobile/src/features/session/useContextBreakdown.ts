import { useCallback, useEffect, useState } from 'react';
import type { ContextBreakdown, SessionHandle } from '@droidmobile/daemon-client';
import { useConnectionStore } from '../../stores/connection';

export type ContextState =
  { status: 'loading' } | { status: 'ready'; data: ContextBreakdown } | { status: 'error' };

/**
 * Loads the daemon's context breakdown while `enabled`. The session screen keeps
 * it enabled for the composer ring, so opening the details sheet is instant; a
 * standalone sheet passes `open` instead. It reloads when `enabled` becomes
 * true, when the connection becomes ready again, when `refreshKey` changes (a
 * turn finished) and on `reload`. A failed load never keeps the previous
 * numbers, so stale values are not shown as current.
 */
export function useContextBreakdown(
  handle: SessionHandle | undefined,
  enabled: boolean,
  refreshKey: string,
) {
  const readyEpoch = useConnectionStore((state) => state.readyEpoch);
  const [state, setState] = useState<ContextState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled || !handle) return undefined;
    // Handles built by older clients may not expose the optional context probe.
    if (typeof handle.getContextBreakdown !== 'function') {
      setState({ status: 'error' });
      return undefined;
    }
    let cancelled = false;
    setState({ status: 'loading' });
    Promise.resolve()
      .then(() => handle.getContextBreakdown())
      .then(
        (data) => {
          if (!cancelled) setState({ status: 'ready', data });
        },
        () => {
          if (!cancelled) setState({ status: 'error' });
        },
      );
    return () => {
      cancelled = true;
    };
  }, [handle, enabled, readyEpoch, refreshKey, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, reload };
}
