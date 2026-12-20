import { startTransition, useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  getCurrentUser,
  getErrorMessage,
  followWorkspace,
  getNewNotificationCount,
  listSidebarSections,
  listWorkspaces,
  setSectionPinned as apiSetSectionPinned,
} from '../api';
import { useNotice, LoadError } from '../components/common';
import { useGatheredReload } from '../features/live';
import { WorkspaceChooserPage } from '../features/onboarding/WorkspaceChooserPage';
import type { SidebarSection, User, WorkspaceSummary } from '../types';
import { WorkspaceContext } from './workspaceContext';
import type { WorkspaceContextValue, WorkspaceEventListener } from './workspaceContext';

interface WorkspaceProviderProps {
  children: ReactNode;
  /** Opened first when the user belongs to it (right after accepting an invitation). */
  preferredWorkspaceId?: string;
}

/** Sidebar data of one workspace. Tagged with the workspace so it is never shown for another. */
interface SidebarData {
  workspaceId: string;
  sections: SidebarSection[];
  unread: number;
}

export function WorkspaceProvider({ children, preferredWorkspaceId }: WorkspaceProviderProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [sidebar, setSidebar] = useState<SidebarData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { setNotice: setToast, toast } = useNotice();

  useEffect(() => {
    let cancelled = false;
    Promise.all([getCurrentUser(), listWorkspaces()])
      .then(([user, list]) => {
        if (cancelled) return;
        setCurrentUser(user);
        setWorkspaces(list);
        setWorkspaceId((list.find((w) => w.id === preferredWorkspaceId) ?? list[0])?.id ?? null);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(getErrorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, preferredWorkspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    Promise.all([listSidebarSections(workspaceId), getNewNotificationCount(workspaceId)])
      .then(([sections, unread]) => {
        if (!cancelled) setSidebar({ workspaceId, sections, unread });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setSidebar({ workspaceId, sections: [], unread: 0 });
        setToast(getErrorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId, setToast]);

  const setSectionPinned = useCallback(
    (sectionId: string, pinned: boolean) => {
      if (!workspaceId) return;
      const apply = (value: boolean) =>
        setSidebar((prev) =>
          prev && prev.workspaceId === workspaceId
            ? { ...prev, sections: prev.sections.map((s) => (s.id === sectionId ? { ...s, pinned: value } : s)) }
            : prev,
        );
      apply(pinned);
      apiSetSectionPinned(workspaceId, sectionId, pinned).catch((error: unknown) => {
        apply(!pinned);
        setToast(getErrorMessage(error));
      });
    },
    [workspaceId, setToast],
  );

  const reloadSections = useCallback((): Promise<void> => {
    if (!workspaceId) return Promise.resolve();
    return listSidebarSections(workspaceId)
      .then((sections) =>
        setSidebar((prev) => (prev && prev.workspaceId === workspaceId ? { ...prev, sections } : prev)),
      )
      .catch((error: unknown) => setToast(getErrorMessage(error)));
  }, [workspaceId, setToast]);

  const reloadUnreadCount = useCallback(() => {
    if (!workspaceId) return;
    getNewNotificationCount(workspaceId)
      .then((unread) =>
        setSidebar((prev) => (prev && prev.workspaceId === workspaceId ? { ...prev, unread } : prev)),
      )
      .catch(() => undefined);
  }, [workspaceId]);

  // Notifications arrive while the app is open: the badge is asked for again when the window comes back.
  useEffect(() => {
    window.addEventListener('focus', reloadUnreadCount);
    return () => window.removeEventListener('focus', reloadUnreadCount);
  }, [reloadUnreadCount]);

  const reloadWorkspaces = useCallback(() => {
    listWorkspaces()
      .then((list) => {
        setWorkspaces(list);
        // A workspace the person no longer belongs to is left for the first one that remains. While the person
        // is choosing (no workspace selected) the choice stays open.
        setWorkspaceId((current) => {
          if (current === null) return null;
          return list.some((w) => w.id === current) ? current : (list[0]?.id ?? null);
        });
      })
      .catch((error: unknown) => setToast(getErrorMessage(error)));
  }, [setToast]);

  const retry = useCallback(() => {
    setLoadError(null);
    setAttempt((value) => value + 1);
  }, []);

  // Back to the main screen with the workspaces and invitations: no workspace is selected, so none is followed.
  const leaveWorkspace = useCallback(() => setWorkspaceId(null), []);

  const enterWorkspace = useCallback((enteredId: string, beforeSwitch?: () => void) => {
    return listWorkspaces()
      .then((list) => {
        // One transition: the router and the selected workspace change together, so the page of the old route
        // never asks the new workspace for a section it does not have.
        startTransition(() => {
          beforeSwitch?.();
          setWorkspaces(list);
          setWorkspaceId(enteredId);
        });
      })
      .catch((error: unknown) => setToast(getErrorMessage(error)));
  }, [setToast]);

  // Other people change the workspace (a section, a role, who belongs): the workspace summary (the person's role and
  // permissions) and the sidebar are loaded again without a word, then the open page is told.
  const [eventListeners] = useState(() => new Set<WorkspaceEventListener>());
  const refreshAfterChange = useGatheredReload(() => {
    reloadWorkspaces();
    reloadSections();
  });
  useEffect(() => {
    if (!workspaceId) return undefined;
    return followWorkspace(workspaceId, (event) => {
      refreshAfterChange();
      eventListeners.forEach((listener) => listener(event));
    });
  }, [workspaceId, refreshAfterChange, eventListeners]);

  const onWorkspaceEvent = useCallback((listener: WorkspaceEventListener) => {
    eventListeners.add(listener);
    return () => {
      eventListeners.delete(listener);
    };
  }, [eventListeners]);

  const workspace = workspaces.find((w) => w.id === workspaceId);
  // Data of the previous workspace is dropped the moment another one is selected.
  const current = sidebar && sidebar.workspaceId === workspaceId ? sidebar : null;

  const value = useMemo<WorkspaceContextValue | null>(() => {
    if (!currentUser || !workspace) return null;
    return {
      currentUser,
      workspaces,
      workspace,
      leaveWorkspace,
      enterWorkspace,
      sections: current?.sections ?? [],
      sectionsReady: current !== null,
      setSectionPinned,
      reloadSections,
      reloadWorkspaces,
      onWorkspaceEvent,
      unreadCount: current?.unread ?? 0,
      reloadUnreadCount,
    };
  }, [
    currentUser,
    workspace,
    workspaces,
    leaveWorkspace,
    enterWorkspace,
    current,
    setSectionPinned,
    reloadSections,
    reloadWorkspaces,
    onWorkspaceEvent,
    reloadUnreadCount,
  ]);

  if (loadError) return <LoadError message={loadError} onRetry={retry} />;
  // Signed in, but no workspace selected: not in any yet (for example the only one removed them), or the person
  // pressed "Change workspace".
  if (currentUser && !workspace) {
    return (
      <>
        <WorkspaceChooserPage workspaces={workspaces} onSelect={setWorkspaceId} onEntered={enterWorkspace} />
        {toast}
      </>
    );
  }
  if (!value) return null;
  return (
    <WorkspaceContext.Provider value={value}>
      {children}
      {toast}
    </WorkspaceContext.Provider>
  );
}
