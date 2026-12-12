import type { DependencyList } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../../api';

/**
 * Loads data when the page opens and whenever `deps` change; `reload` asks again after an error. An answer that
 * arrives after the deps changed or the page closed is dropped. `setData` lets the page apply a local change (a
 * rename, a deletion) without asking again.
 */
export function useLoad<T>(load: () => Promise<T>, deps: DependencyList) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((failure: unknown) => {
        if (!cancelled) setError(getErrorMessage(failure));
      });
    return () => {
      cancelled = true;
    };
    // `load` is a new function on every render: the caller lists what it really depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const reload = useCallback(() => {
    setError(null);
    setAttempt((value) => value + 1);
  }, []);

  return { data, error, reload, setData };
}
