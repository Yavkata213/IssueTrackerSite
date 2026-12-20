// Creating a workspace. Anyone with an account can start one; they become its Owner. (Changing a
// workspace is in `workspace.ts`; this is the only call that is not scoped to an existing one.)

import type { DeletedWorkspace, Workspace } from '../types';
import { serverRequest } from './serverSession';

export interface CreateWorkspaceInput {
  name: string;
  /** Lowercase letters, digits and hyphens; unique across all workspaces. */
  slug: string;
}

/**
 * POST /workspaces   { name, slug }
 * The signed-in user becomes the Owner. The backend creates, in one transaction: the workspace, the
 * workspace roles Owner (every permission) and Member (can see all sections) and the owner's
 * membership. No section exists yet: people create sections, and their roles and statuses, themselves.
 * At most 5 workspaces per owner. Returns the new workspace.
 */
export async function createWorkspace(input: CreateWorkspaceInput): Promise<Workspace> {
  return serverRequest<Workspace>({ method: 'post', url: '/workspaces', data: { name: input.name, slug: input.slug } });
}

/**
 * POST /workspaces/{workspaceId}/owner   { userId, password }   (204)
 * The owner hands the workspace to another active member and stays as a member with the default role.
 * Needs the owner's own password. The new owner must own fewer than 5 workspaces.
 */
export async function transferWorkspaceOwnership(workspaceId: string, userId: string, password: string): Promise<void> {
  await serverRequest({ method: 'post', url: `/workspaces/${workspaceId}/owner`, data: { userId, password } });
}

/**
 * DELETE /workspaces/{workspaceId}   { password }   (204)
 * The owner hides the workspace from everyone for 30 days; open invitations are withdrawn. Needs the owner's own
 * password. Until `purgeAt` the owner can restore it (see `listDeletedWorkspaces`).
 */
export async function deleteWorkspace(workspaceId: string, password: string): Promise<void> {
  await serverRequest({ method: 'delete', url: `/workspaces/${workspaceId}`, data: { password } });
}

/** GET /me/deleted-workspaces: the workspaces the person deleted and can still restore, newest deletion first. */
export async function listDeletedWorkspaces(): Promise<DeletedWorkspace[]> {
  return serverRequest<DeletedWorkspace[]>({ method: 'get', url: '/me/deleted-workspaces' });
}

/** POST /me/deleted-workspaces/{workspaceId}/restore   (204). Refused over the limit of 5 owned workspaces. */
export async function restoreWorkspace(workspaceId: string): Promise<void> {
  await serverRequest({ method: 'post', url: `/me/deleted-workspaces/${workspaceId}/restore` });
}
