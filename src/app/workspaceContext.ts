import { createContext, useContext } from 'react';
import type { WorkspaceEvent } from '../api';
import type { SidebarSection, User, WorkspaceSummary } from '../types';

export type WorkspaceEventListener = (event: WorkspaceEvent) => void;

export interface WorkspaceContextValue {
  currentUser: User;
  workspaces: WorkspaceSummary[];
  /** The selected workspace. The frontend always works inside exactly one. */
  workspace: WorkspaceSummary;
  /** Goes back to the main screen with the workspaces and invitations (no workspace is selected there). */
  leaveWorkspace: () => void;
  /**
   * Opens a workspace the person just joined: loads the workspaces again, then selects it. `beforeSwitch` runs in
   * the same transition as the switch (the sidebar uses it to go to the home page).
   */
  enterWorkspace: (workspaceId: string, beforeSwitch?: () => void) => Promise<void>;
  /** Sections of the selected workspace; empty until they are loaded. */
  sections: SidebarSection[];
  /** False while the sections of the selected workspace are loading. */
  sectionsReady: boolean;
  setSectionPinned: (sectionId: string, pinned: boolean) => void;
  /** Loads the sections again, e.g. after the section settings changed a name, key or icon. */
  reloadSections: () => Promise<void>;
  /** Loads the workspaces again, e.g. after the workspace settings changed a name or logo. */
  reloadWorkspaces: () => void;
  /**
   * Listens to workspace-level changes of other people (see `useWorkspaceEvents`, which pages use). The provider has
   * already loaded the workspaces and the sidebar again when a listener hears of it. Returns how to stop.
   */
  onWorkspaceEvent: (listener: WorkspaceEventListener) => () => void;
  /** Notifications the person has not seen yet (the badge of the Inbox in the sidebar). */
  unreadCount: number;
  /** Asks the server for the count again, e.g. after the inbox was read. */
  reloadUnreadCount: () => void;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('useWorkspace must be used inside <WorkspaceProvider>');
  return value;
}
