// "View members" of a role: who has a section role (in one section) or a workspace role.
// Every function is one request to the backend, which checks scope, permission and input.

import type { RoleMember, User } from '../types';
import { serverRequest } from './serverSession';
import { sectionUrl, workspaceUrl } from './urls';

// ---- Section roles --------------------------------------------------

/**
 * GET /workspaces/{workspaceId}/sections/{sectionId}/roles/{roleId}/members
 * Needs `section.settings.edit` (the page it is shown on). Oldest first.
 */
export async function listSectionRoleMembers(
  workspaceId: string,
  sectionId: string,
  roleId: string,
): Promise<RoleMember[]> {
  return serverRequest<RoleMember[]>({ method: 'get', url: `${sectionUrl(workspaceId, sectionId)}/roles/${roleId}/members` });
}

/**
 * GET /workspaces/{workspaceId}/sections/{sectionId}/member-candidates?search=
 * Active workspace members who are not in the section yet (at most 20). Needs `section.members.manage`.
 */
export async function listSectionMemberCandidates(
  workspaceId: string,
  sectionId: string,
  search: string,
): Promise<User[]> {
  return serverRequest<User[]>({ method: 'get', url: `${sectionUrl(workspaceId, sectionId)}/member-candidates`, params: { search } });
}

/**
 * POST /workspaces/{workspaceId}/sections/{sectionId}/members   { userId, roleId }
 * Needs `section.members.manage`. The user must be an active member of the workspace.
 */
export async function addSectionMember(
  workspaceId: string,
  sectionId: string,
  roleId: string,
  userId: string,
): Promise<RoleMember> {
  return serverRequest<RoleMember>({ method: 'post', url: `${sectionUrl(workspaceId, sectionId)}/members`, data: { userId, roleId } });
}

/**
 * DELETE /workspaces/{workspaceId}/sections/{sectionId}/members/{userId}
 * Needs `section.members.manage`. Removes the person from the section. Refused when nobody
 * with the permission to manage roles would be left.
 */
export async function removeSectionMember(workspaceId: string, sectionId: string, userId: string): Promise<void> {
  return serverRequest({ method: 'delete', url: `${sectionUrl(workspaceId, sectionId)}/members/${userId}` });
}

// ---- Workspace roles ------------------------------------------------

/**
 * GET /workspaces/{workspaceId}/roles/{roleId}/members
 * Needs `workspace.settings.roles`. Ordered by the date they joined the workspace.
 */
export async function listWorkspaceRoleMembers(workspaceId: string, roleId: string): Promise<RoleMember[]> {
  return serverRequest<RoleMember[]>({ method: 'get', url: `${workspaceUrl(workspaceId)}/roles/${roleId}/members` });
}

/**
 * GET /workspaces/{workspaceId}/roles/{roleId}/member-candidates?search=
 * Active members who have another role (at most 20; the owner is never offered).
 * Needs `workspace.members.roles.assign`.
 */
export async function listWorkspaceRoleCandidates(
  workspaceId: string,
  roleId: string,
  search: string,
): Promise<User[]> {
  return serverRequest<User[]>({
    method: 'get',
    url: `${workspaceUrl(workspaceId)}/roles/${roleId}/member-candidates`,
    params: { search },
  });
}

/**
 * PUT /workspaces/{workspaceId}/members/{userId}/role   { roleId }
 * Needs `workspace.members.roles.assign`. A member has one workspace role, so this replaces
 * the previous one. The Owner role cannot be handed out here.
 */
export async function assignWorkspaceRole(workspaceId: string, roleId: string, userId: string): Promise<RoleMember> {
  return serverRequest<RoleMember>({ method: 'put', url: `${workspaceUrl(workspaceId)}/members/${userId}/role`, data: { roleId } });
}

/**
 * DELETE /workspaces/{workspaceId}/roles/{roleId}/members/{userId}
 * Needs `workspace.members.roles.assign`. A member cannot be without a workspace role, so the
 * person gets the default role of the workspace.
 */
export async function resetWorkspaceMemberRole(workspaceId: string, roleId: string, userId: string): Promise<void> {
  return serverRequest({ method: 'delete', url: `${workspaceUrl(workspaceId)}/roles/${roleId}/members/${userId}` });
}
