import { useCallback, useEffect, useRef } from 'react';

/** How long changes are gathered before the page is reloaded: a burst of events reloads once. */
const GATHER_MS = 300;

/** Returns a function that runs `reload` shortly after the last call. A pending reload is dropped on unmount. */
export function useGatheredReload(reload: () => void): () => void {
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(reload);
  useEffect(() => {
    latest.current = reload;
  });
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => latest.current(), GATHER_MS);
  }, []);
}
