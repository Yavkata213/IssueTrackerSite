import { useCallback, useEffect, useMemo, useState } from 'react';

// A personal view setting, kept per browser: which columns of a section this person hid. Only ids are stored.
const STORAGE_PREFIX = 'hidden-statuses';

function storageKey(userId: string, sectionId: string): string {
  return `${STORAGE_PREFIX}:${userId}:${sectionId}`;
}

function read(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
  } catch {
    // Storage can be blocked, or the value is damaged: nothing is hidden then.
    return [];
  }
}

function write(key: string, ids: string[]): void {
  try {
    if (ids.length === 0) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Not saved; the choice still applies to this page.
  }
}

export interface HiddenStatuses {
  /** Ids of the hidden statuses that still exist. */
  hiddenIds: ReadonlySet<string>;
  hide: (statusId: string) => void;
  show: (statusId: string) => void;
  showAll: () => void;
}

/**
 * The statuses this person hid in one section. `existingIds` are the statuses the section has now: an id of a removed
 * status is dropped from the stored list the next time it is saved, so the list cannot grow for ever.
 */
export function useHiddenStatuses(userId: string, sectionId: string, existingIds: string[]): HiddenStatuses {
  const key = storageKey(userId, sectionId);
  const [state, setState] = useState(() => ({ key, ids: read(key) }));

  // The section is known only after the board has loaded: read the list again when the key changes.
  if (state.key !== key) setState({ key, ids: read(key) });
  const stored = state.ids;

  // Another tab of the same browser changed the list.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) setState({ key, ids: read(key) });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  const existing = useMemo(() => new Set(existingIds), [existingIds]);
  const hiddenIds = useMemo(() => new Set(stored.filter((id) => existing.has(id))), [stored, existing]);

  const update = useCallback(
    (next: string[]) => {
      setState({ key, ids: next });
      write(key, next);
    },
    [key],
  );

  const hide = useCallback((statusId: string) => update([...hiddenIds, statusId]), [hiddenIds, update]);
  const show = useCallback(
    (statusId: string) => update([...hiddenIds].filter((id) => id !== statusId)),
    [hiddenIds, update],
  );
  const showAll = useCallback(() => update([]), [update]);

  return { hiddenIds, hide, show, showAll };
}
