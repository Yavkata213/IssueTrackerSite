import { useEffect, useRef } from 'react';
import { useWorkspace } from '../../app/workspaceContext';
import type { WorkspaceEvent } from '../../api';

/**
 * Calls `onEvent` for every workspace-level change made by someone else while the page is open (your own are
 * already shown) and after a lost connection. The newest `onEvent` is always the one called.
 */
export function useWorkspaceEvents(onEvent: (event: WorkspaceEvent) => void) {
  const { currentUser, onWorkspaceEvent } = useWorkspace();
  const latest = useRef(onEvent);
  useEffect(() => {
    latest.current = onEvent;
  });

  useEffect(
    () =>
      onWorkspaceEvent((event) => {
        if (event.type === 'workspace' && event.actorId === currentUser.id) return;
        latest.current(event);
      }),
    [onWorkspaceEvent, currentUser.id],
  );
}

/**
 * True for changes that can alter what the person sees or may do (roles, memberships, section settings, a lost
 * membership), as opposed to invitations and the workspace's own name or logo.
 */
export function changesAccess(event: WorkspaceEvent): boolean {
  if (event.type === 'reconnected') return true;
  return !event.action.startsWith('invitation.') && event.action !== 'workspace.updated';
}
