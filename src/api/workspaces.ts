// Creating a workspace. Anyone with an account can start one; they become its Owner. (Changing a
// workspace is in `workspace.ts`; this is the only call that is not scoped to an existing one.)

import type { Workspace } from '../types';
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
