import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, getErrorMessage } from '../../api';

function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'FORBIDDEN';
}

/**
 * The data of a settings page: loaded when the page opens (and again when `key` changes), changeable in place with
 * `patch` after a save, and loaded again without a word with `refresh` when someone else changed it.
 *
 * `data` is `undefined` while loading and `null` when the thing does not exist. `forbidden` is true while the person
 * may not see the page: a refresh that finds the permission gone sets it, one that finds it back clears it.
 * Other failures of the first load are `loadError` (`retry` loads again); a failed refresh is ignored.
 */
export function useSettingsData<T>(key: string, fetch: () => Promise<T | null>, enabled = true) {
  const [data, setData] = useState<T | null | undefined>(undefined);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const latestFetch = useRef(fetch);
  useEffect(() => {
    latestFetch.current = fetch;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    latestFetch
      .current()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (isForbidden(error)) setForbidden(true);
        else setLoadError(getErrorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [key, enabled, attempt]);

  const retry = useCallback(() => {
    setLoadError(null);
    setAttempt((value) => value + 1);
  }, []);

  const refresh = useCallback(() => {
    latestFetch
      .current()
      .then((result) => {
        setForbidden(false);
        setData(result);
      })
      .catch((error: unknown) => {
        if (isForbidden(error)) setForbidden(true);
      });
  }, []);

  const patch = useCallback((update: (current: T) => T) => setData((prev) => (prev ? update(prev) : prev)), []);

  return { data, forbidden, loadError, retry, refresh, patch };
}
