// Section settings API: General, Members and roles, Category, statuses, and creating a section.
// Every function is one request to the backend, which checks scope, permission and input; a refusal
// arrives as an `ApiError`.

import type {
  CategoryDetail,
  DeletedSection,
  RoleDetail,
  RoleInput,
  Section,
  SectionSettingsData,
  Status,
} from '../types';
import { serverRequest, serverRequestOrNull } from './serverSession';
import { sectionUrl, workspaceUrl } from './urls';

function categoriesUrl(workspaceId: string, sectionId: string): string {
  return `${sectionUrl(workspaceId, sectionId)}/categories`;
}

function statusesUrl(workspaceId: string, sectionId: string): string {
  return `${sectionUrl(workspaceId, sectionId)}/statuses`;
}

function sectionRolesUrl(workspaceId: string, sectionId: string): string {
  return `${sectionUrl(workspaceId, sectionId)}/roles`;
}

/**
 * GET /workspaces/{workspaceId}/sections/by-key/{sectionKey}/settings
 * Returns `null` when the section does not exist (an old key still finds the section).
 * Throws FORBIDDEN without `section.settings.edit`.
 */
export async function getSectionSettings(
  workspaceId: string,
  sectionKey: string,
): Promise<SectionSettingsData | null> {
  return serverRequestOrNull<SectionSettingsData>({
    method: 'get',
    url: `${workspaceUrl(workspaceId)}/sections/by-key/${encodeURIComponent(sectionKey)}/settings`,
  });
}

// ---- General --------------------------------------------------------

export interface SectionGeneralInput {
  name: string;
  /** 2 to 5 capital letters, unique in the workspace. */
  key: string;
  /** Name from the fixed icon set. */
  icon: string;
  description: string;
}

/**
 * PATCH /workspaces/{workspaceId}/sections/{sectionId}
 * Needs `section.settings.edit`. Changing the key renames the issue ids; the old key is kept
 * so old links redirect.
 */
export async function updateSectionGeneral(
  workspaceId: string,
  sectionId: string,
  input: SectionGeneralInput,
): Promise<Section> {
  return serverRequest<Section>({ method: 'patch', url: sectionUrl(workspaceId, sectionId), data: input });
}

// ---- Roles ----------------------------------------------------------

export type SectionRoleInput = RoleInput;

/**
 * POST /workspaces/{workspaceId}/sections/{sectionId}/roles
 * Needs `section.members.manage`. Returns the new role.
 */
export async function createRole(
  workspaceId: string,
  sectionId: string,
  input: SectionRoleInput,
): Promise<RoleDetail> {
  return serverRequest<RoleDetail>({ method: 'post', url: sectionRolesUrl(workspaceId, sectionId), data: input });
}

/**
 * PUT /workspaces/{workspaceId}/sections/{sectionId}/roles/{roleId}
 * Needs `section.members.manage`. Replaces name, description and permissions; members of the
 * role get the new permissions at once.
 */
export async function updateRole(
  workspaceId: string,
  sectionId: string,
  roleId: string,
  input: SectionRoleInput,
): Promise<RoleDetail> {
  return serverRequest<RoleDetail>({ method: 'put', url: `${sectionRolesUrl(workspaceId, sectionId)}/${roleId}`, data: input });
}

/**
 * DELETE /workspaces/{workspaceId}/sections/{sectionId}/roles/{roleId}
 * Needs `section.members.manage`. Built-in roles and roles that still have members are refused.
 */
export async function deleteRole(workspaceId: string, sectionId: string, roleId: string): Promise<void> {
  return serverRequest({ method: 'delete', url: `${sectionRolesUrl(workspaceId, sectionId)}/${roleId}` });
}

// ---- Categories -----------------------------------------------------

export interface CategoryInput {
  name: string;
  description: string;
  /** `#RRGGBB`. */
  color: string;
  showOnCards: boolean;
  isArchived: boolean;
}

/**
 * POST /workspaces/{workspaceId}/sections/{sectionId}/categories
 * Needs `section.categories.manage`. Returns the new category.
 */
export async function createCategory(
  workspaceId: string,
  sectionId: string,
  input: CategoryInput,
): Promise<CategoryDetail> {
  return serverRequest<CategoryDetail>({ method: 'post', url: categoriesUrl(workspaceId, sectionId), data: input });
}

/**
 * PUT /workspaces/{workspaceId}/sections/{sectionId}/categories/{categoryId}
 * Needs `section.categories.manage`. Returns the updated category.
 */
export async function updateCategory(
  workspaceId: string,
  sectionId: string,
  categoryId: string,
  input: CategoryInput,
): Promise<CategoryDetail> {
  return serverRequest<CategoryDetail>({
    method: 'put',
    url: `${categoriesUrl(workspaceId, sectionId)}/${categoryId}`,
    data: input,
  });
}

/**
 * DELETE /workspaces/{workspaceId}/sections/{sectionId}/categories/{categoryId}
 * Needs `section.categories.manage`. Removes the category from the issues that use it.
 */
export async function deleteCategory(workspaceId: string, sectionId: string, categoryId: string): Promise<void> {
  return serverRequest({ method: 'delete', url: `${categoriesUrl(workspaceId, sectionId)}/${categoryId}` });
}

// ---- Statuses ------------------------------------------------------

export interface StatusInput {
  name: string;
  /** `#RRGGBB`. */
  color: string;
}

/**
 * POST /workspaces/{workspaceId}/sections/{sectionId}/statuses
 * Needs `section.statuses.manage`. The status is added at the end of the board. Returns the new status.
 */
export async function createStatus(workspaceId: string, sectionId: string, input: StatusInput): Promise<Status> {
  return serverRequest<Status>({ method: 'post', url: statusesUrl(workspaceId, sectionId), data: input });
}

/**
 * PUT /workspaces/{workspaceId}/sections/{sectionId}/statuses/{statusId}
 * Needs `section.statuses.manage`. Renames and recolours; the place on the board stays.
 */
export async function updateStatus(
  workspaceId: string,
  sectionId: string,
  statusId: string,
  input: StatusInput,
): Promise<Status> {
  return serverRequest<Status>({
    method: 'put',
    url: `${statusesUrl(workspaceId, sectionId)}/${statusId}`,
    data: input,
  });
}

/**
 * DELETE /workspaces/{workspaceId}/sections/{sectionId}/statuses/{statusId}
 * Needs `section.statuses.manage`. Refused while issues are in the status; the columns after it move up.
 */
export async function deleteStatus(workspaceId: string, sectionId: string, statusId: string): Promise<void> {
  return serverRequest({ method: 'delete', url: `${statusesUrl(workspaceId, sectionId)}/${statusId}` });
}

// ---- Creating a section ---------------------------------------------

/**
 * POST /workspaces/{workspaceId}/sections
 * Needs `workspace.sections.create`. The creator becomes a member with the section role Admin; the section
 * starts with the role Member as its default and has no statuses.
 */
export async function createSection(workspaceId: string, input: SectionGeneralInput): Promise<Section> {
  return serverRequest<Section>({ method: 'post', url: `${workspaceUrl(workspaceId)}/sections`, data: input });
}

/**
 * DELETE /workspaces/{workspaceId}/sections/{sectionId}   (204)
 * Hides the section for 30 days (its key stays reserved). Only the workspace owner may do it.
 */
export async function deleteSection(workspaceId: string, sectionId: string): Promise<void> {
  await serverRequest({ method: 'delete', url: sectionUrl(workspaceId, sectionId) });
}

/** GET /workspaces/{workspaceId}/deleted-sections: sections that can still be restored (owner only). */
export async function listDeletedSections(workspaceId: string): Promise<DeletedSection[]> {
  return serverRequest<DeletedSection[]>({ method: 'get', url: `/workspaces/${workspaceId}/deleted-sections` });
}

/** POST /workspaces/{workspaceId}/sections/{sectionId}/restore   (204, owner only) */
export async function restoreSection(workspaceId: string, sectionId: string): Promise<void> {
  await serverRequest({ method: 'post', url: `${sectionUrl(workspaceId, sectionId)}/restore` });
}
