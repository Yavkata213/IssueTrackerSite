// Thin API layer. Pages only talk to these functions; each one is a request to the backend.
//
// Rules every function follows:
// - async and typed;
// - every workspace-owned read or write takes `workspaceId` (and the parent id), the way the URL is
//   `/workspaces/{id}/sections/{id}/...`;
// - the backend checks scope, permission and input, and a refusal arrives as an `ApiError`;
// - the current user is implicit (the access token), it is never passed in.

import type { SectionBoardData, SidebarSection, Status, User, WorkspaceSummary } from '../types';
import { fetchServerUser, serverRequest, serverRequestOrNull } from './serverSession';
import { issueUrl, sectionUrl, workspaceUrl } from './urls';

export { ApiError, getErrorMessage } from './errors';
export * from './settings';
export * from './workspace';
export * from './roleMembers';
export * from './presets';
export { getSectionAuditLog, getWorkspaceAuditLog } from './audit';
export { getInbox, getNewNotificationCount, getNotificationSettings, markNotificationsRead, saveNotificationSettings } from './inbox';
export * from './issues';
export { fetchFile, fileObjectUrl, isApiPath } from './files';
export { followIssue, followSection, followWorkspace } from './live';
export type { LiveEvent, LiveViewer, WorkspaceEvent } from './live';
export { getDescriptionVersion, listDescriptionVersions, restoreDescriptionVersion } from './descriptionVersions';
export { openLiveDoc } from './liveDoc';
export type { LiveDocHandle } from './liveDoc';
export * from './auth';
export * from './invitations';
export { onSessionEnded } from './session';
export * from './workspaces';


/** GET /me */
export async function getCurrentUser(): Promise<User> {
  return fetchServerUser();
}

/** GET /workspaces: workspaces of the current user, with member count, the user's role and permissions. */
export async function listWorkspaces(): Promise<WorkspaceSummary[]> {
  return serverRequest<WorkspaceSummary[]>({ method: 'get', url: '/workspaces' });
}

/**
 * GET /workspaces/{workspaceId}/sections: the sections the user can see (all of them with
 * `workspace.sections.view`, otherwise those where they have a role), with pin
 * state and role. The role is the user's own, or the section's default role when they have none.
 */
export async function listSidebarSections(workspaceId: string): Promise<SidebarSection[]> {
  return serverRequest<SidebarSection[]>({ method: 'get', url: `${workspaceUrl(workspaceId)}/sections` });
}

/** PUT or DELETE /workspaces/{workspaceId}/sections/{sectionId}/pin */
export async function setSectionPinned(
  workspaceId: string,
  sectionId: string,
  pinned: boolean,
): Promise<void> {
  return serverRequest({ method: pinned ? 'put' : 'delete', url: `${sectionUrl(workspaceId, sectionId)}/pin` });
}

/**
 * GET /workspaces/{workspaceId}/sections/by-key/{sectionKey}/board
 * Returns `null` when the workspace has no section with this key.
 */
export async function getSectionBoard(
  workspaceId: string,
  sectionKey: string,
): Promise<SectionBoardData | null> {
  return serverRequestOrNull<SectionBoardData>({
    method: 'get',
    url: `${workspaceUrl(workspaceId)}/sections/by-key/${encodeURIComponent(sectionKey)}/board`,
  });
}

export interface MoveIssueInput {
  statusId: string;
  boardPosition: number;
}

/**
 * PATCH /workspaces/{workspaceId}/sections/{sectionId}/issues/{issueId}/board-position
 * Needs `issue.move`. The status must belong to the same section.
 */
export async function moveIssue(
  workspaceId: string,
  sectionId: string,
  issueId: string,
  input: MoveIssueInput,
): Promise<void> {
  return serverRequest({
    method: 'patch',
    url: `${issueUrl(workspaceId, sectionId, issueId)}/board-position`,
    data: input,
  });
}

/**
 * PUT /workspaces/{workspaceId}/sections/{sectionId}/statuses/order
 * Needs `status.reorder`. `orderedStatusIds` must list every status of the section once;
 * `orderedStatusIds[i]` gets position `i`.
 */
export async function reorderStatuses(
  workspaceId: string,
  sectionId: string,
  orderedStatusIds: string[],
): Promise<Status[]> {
  return serverRequest<Status[]>({
    method: 'put',
    url: `${sectionUrl(workspaceId, sectionId)}/statuses/order`,
    data: { orderedStatusIds },
  });
}
