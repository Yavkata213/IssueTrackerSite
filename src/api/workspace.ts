// Workspace settings API: General, Roles & permissions, Members. Every function is one request to
// the backend, which checks scope, permission and input; a refusal arrives as an `ApiError`.

import type {
  RoleDetail,
  RoleInput,
  Workspace,
  WorkspaceMemberPage,
  WorkspaceMemberQuery,
  WorkspaceSettingsData,
} from '../types';
import { serverRequest } from './serverSession';
import { workspaceUrl } from './urls';

/**
 * GET /workspaces/{workspaceId}/settings
 * Everything the General and Roles tabs show. Throws FORBIDDEN without `workspace.settings.edit`.
 */
export async function getWorkspaceSettings(workspaceId: string): Promise<WorkspaceSettingsData> {
  return serverRequest<WorkspaceSettingsData>({ method: 'get', url: `${workspaceUrl(workspaceId)}/settings` });
}

// ---- General --------------------------------------------------------

/** What happens to the logo when the form is saved. */
export type LogoChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'replace'; file: File };

export interface WorkspaceGeneralInput {
  name: string;
  /** Lowercase letters, digits and hyphens; unique across all workspaces. */
  slug: string;
  /** A WORKSPACE-scope role of this workspace. */
  defaultRoleId: string;
  logo: LogoChange;
}

/**
 * PATCH /workspaces/{workspaceId}   (multipart when the logo is replaced)
 * Needs `workspace.settings.edit`. Returns the updated workspace. JSON when the logo is kept or removed;
 * multipart (the same JSON as the part "data", the picture as "logo") when it is replaced. The server checks
 * that the logo is a square PNG/JPG of at least 128 x 128 px.
 */
export async function updateWorkspaceGeneral(workspaceId: string, input: WorkspaceGeneralInput): Promise<Workspace> {
  const data = {
    name: input.name,
    slug: input.slug,
    defaultRoleId: input.defaultRoleId,
    removeLogo: input.logo.kind === 'remove',
  };
  const url = workspaceUrl(workspaceId);
  if (input.logo.kind !== 'replace') return serverRequest<Workspace>({ method: 'patch', url, data });

  const form = new FormData();
  form.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }));
  form.append('logo', input.logo.file);
  return serverRequest<Workspace>({ method: 'patch', url, data: form, timeout: 60_000 });
}

// ---- Roles ----------------------------------------------------------

/** POST /workspaces/{workspaceId}/roles. Needs `workspace.settings.roles`. Returns the new role. */
export async function createWorkspaceRole(workspaceId: string, input: RoleInput): Promise<RoleDetail> {
  return serverRequest<RoleDetail>({ method: 'post', url: `${workspaceUrl(workspaceId)}/roles`, data: input });
}

/**
 * PUT /workspaces/{workspaceId}/roles/{roleId}
 * Needs `workspace.settings.roles`. Members of the role get the new permissions at once.
 * The Owner role cannot be changed. "View members" is added when another member permission is on.
 */
export async function updateWorkspaceRole(workspaceId: string, roleId: string, input: RoleInput): Promise<RoleDetail> {
  return serverRequest<RoleDetail>({ method: 'put', url: `${workspaceUrl(workspaceId)}/roles/${roleId}`, data: input });
}

/**
 * DELETE /workspaces/{workspaceId}/roles/{roleId}
 * Needs `workspace.settings.roles`. Refused for the Owner role, the default role of the
 * workspace, roles that still have members and roles an open invitation names.
 */
export async function deleteWorkspaceRole(workspaceId: string, roleId: string): Promise<void> {
  return serverRequest({ method: 'delete', url: `${workspaceUrl(workspaceId)}/roles/${roleId}` });
}

// ---- Members --------------------------------------------------------

/**
 * GET /workspaces/{workspaceId}/members?search=&roleId=&sectionId=&status=&sort=&page=&size=
 * Needs `workspace.members.view`. The server filters, sorts and pages; an empty role or section filter is
 * left out of the request. Invited people (pending invitations) are rows with status `INVITED`; they have
 * no section roles.
 */
export async function listWorkspaceMembers(
  workspaceId: string,
  query: WorkspaceMemberQuery,
): Promise<WorkspaceMemberPage> {
  return serverRequest<WorkspaceMemberPage>({
    method: 'get',
    url: `${workspaceUrl(workspaceId)}/members`,
    params: {
      search: query.search,
      roleId: query.roleId ?? undefined,
      sectionId: query.sectionId ?? undefined,
      status: query.status,
      sort: query.sort,
      page: query.page,
      size: query.pageSize,
    },
  });
}
