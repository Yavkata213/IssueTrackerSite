import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage, listWorkspaceIssues } from '../../api';
import type { IssueListItem, PresetFilters, User, WorkspaceIssues } from '../../types';

/** How long typing in the search box waits for the next key before the issues are asked for. */
const SEARCH_DELAY_MS = 300;

/** Loading stops here, so that a runaway list cannot fill the browser; the page then says so. */
const MAX_ISSUES = 50_000;

interface Loaded {
  /** The filters this result belongs to, so a stale answer is never shown for newer filters. */
  key: string;
  data: WorkspaceIssues;
  /** True while more slices are still being asked for. */
  loadingMore: boolean;
  /** True when loading stopped at `MAX_ISSUES` although there were more. */
  capped: boolean;
}

/** Cards of one section keep their order on the board; sections come one after the other. */
function byBoardOrder(first: IssueListItem, second: IssueListItem): number {
  if (first.sectionId !== second.sectionId) return first.sectionId < second.sectionId ? -1 : 1;
  return first.boardPosition - second.boardPosition || (first.id < second.id ? -1 : 1);
}

/** Adds a slice to what was loaded: an issue that came twice (it changed meanwhile) is replaced, not repeated. */
function merge(loaded: WorkspaceIssues, slice: WorkspaceIssues): WorkspaceIssues {
  const issues = new Map(loaded.issues.map((issue) => [issue.id, issue]));
  slice.issues.forEach((issue) => issues.set(issue.id, issue));
  const members = new Map<string, User>(loaded.members.map((member) => [member.id, member]));
  slice.members.forEach((member) => members.set(member.id, member));
  return {
    ...loaded,
    issues: [...issues.values()].sort(byBoardOrder),
    members: [...members.values()],
    nextAfter: slice.nextAfter,
  };
}

/**
 * Loads the issues for the filters, one slice after the other: the first cards appear at once and the rest fills in.
 * Only a change of the search text waits (typing sends one request, not one per key); every other change (chips,
 * grouping, the filter dialog) asks at once. `reload` asks again with the same filters (after an issue was changed
 * in the panel); the cards on screen stay until the new list is complete, so the board does not shrink and grow.
 */
export function useWorkspaceIssues(workspaceId: string, filters: PresetFilters) {
  const key = JSON.stringify(filters);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The search text of the latest request (or of the one waiting to be sent), to tell typing from other changes.
  const askedSearch = useRef(filters.search);
  // The filters of the list on screen: a reload of the same filters is kept back until it is complete.
  const shownKey = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const wanted: PresetFilters = JSON.parse(key) as PresetFilters;
    const isTyping = wanted.search !== askedSearch.current;
    askedSearch.current = wanted.search;
    const showEachSlice = shownKey.current !== key;

    const show = (data: WorkspaceIssues, loadingMore: boolean, capped: boolean) => {
      shownKey.current = key;
      setLoaded({ key, data, loadingMore, capped });
    };

    const load = async () => {
      try {
        let data = await listWorkspaceIssues(workspaceId, wanted);
        while (!cancelled) {
          const more = Boolean(data.nextAfter);
          const capped = more && data.issues.length >= MAX_ISSUES;
          const last = !more || capped;
          if (showEachSlice || last) show(data, !last, capped);
          if (last) break;
          const slice = await listWorkspaceIssues(workspaceId, wanted, data.nextAfter ?? undefined);
          if (cancelled) return;
          data = merge(data, slice);
        }
        if (!cancelled) setError(null);
      } catch (failure) {
        if (!cancelled) setError(getErrorMessage(failure));
      }
    };

    if (!isTyping) {
      void load();
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setTimeout(() => void load(), SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [workspaceId, key, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  return {
    data: loaded?.data ?? null,
    error,
    reload,
    loading: loaded?.key !== key && error === null,
    loadingMore: loaded?.loadingMore ?? false,
    capped: loaded?.capped ?? false,
  };
}
