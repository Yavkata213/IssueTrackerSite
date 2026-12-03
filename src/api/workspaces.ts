// Creating a workspace. Anyone with an account can start one; they become its Owner. (Changing a
// workspace is in `workspace.ts`; this is the only call that is not scoped to an existing one.)

import type { Workspace } from '../types';
import { LIMITS } from '../utils/limits';
import { isValidWorkspaceSlug } from '../utils/workspaceSlug';
import { ApiError } from './errors';
import { cleanText, clone, recordAudit } from './internal';
import { serverRequest } from './serverSession';
import { createDefaultRoles, workspaceMembers, workspaceMeta, workspaces } from './mockData';
import { currentUserId, isServerSession } from './session';

/** Most workspaces one account can own. The backend applies the same limit. */
const MAX_OWNED_WORKSPACES = 5;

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
 * Returns the new workspace.
 */
export async function createWorkspace(input: CreateWorkspaceInput): Promise<Workspace> {
  if (isServerSession()) {
    return serverRequest<Workspace>({ method: 'post', url: '/workspaces', data: { name: input.name, slug: input.slug } });
  }

  const userId = currentUserId();
  const name = cleanText(input.name, 'Workspace name', LIMITS.workspaceName, true, 'name');
  const slug = input.slug.trim();
  if (!isValidWorkspaceSlug(slug)) {
    throw new ApiError(
      'VALIDATION',
      `Use ${LIMITS.workspaceSlugMin}–${LIMITS.workspaceSlugMax} lowercase letters, digits and hyphens.`,
      'slug',
    );
  }
  if (workspaces.some((w) => w.slug === slug)) {
    throw new ApiError('VALIDATION', 'This URL is already used by another workspace.', 'slug');
  }
  if (workspaces.filter((w) => w.ownerId === userId).length >= MAX_OWNED_WORKSPACES) {
    throw new ApiError('VALIDATION', `You can own at most ${MAX_OWNED_WORKSPACES} workspaces.`);
  }

  const workspace: Workspace = {
    id: crypto.randomUUID(),
    name,
    slug,
    ownerId: userId,
    logoUrl: null,
    defaultRoleId: null,
  };
  workspaces.push(workspace);
  workspaceMeta[workspace.id] = { unread: 0 };
  const { ownerRoleId, defaultRoleId } = createDefaultRoles(workspace.id);
  workspace.defaultRoleId = defaultRoleId;
  const now = new Date().toISOString();
  workspaceMembers.push({
    workspaceId: workspace.id,
    userId,
    roleId: ownerRoleId,
    status: 'ACTIVE',
    joinedAt: now,
    lastActiveAt: now,
  });

  recordAudit({ log: 'WORKSPACE', workspaceId: workspace.id, sectionId: null, action: 'workspace.created', targetType: 'WORKSPACE', targetId: workspace.id });
  return clone(workspace);
}
