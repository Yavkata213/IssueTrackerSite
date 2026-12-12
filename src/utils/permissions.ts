// Permission keys the UI checks. They must match the keys of the permission catalog
// (`permissions.key` in docs/schema.sql). The catalog itself comes from the API.
export const PERMISSION = {
  /**
   * Only the section's default Member role shows it: when on, everyone in the workspace sees the section, even
   * without `workspace.sections.view`. Any other role in the section already lets its holder see it.
   */
  sectionView: 'section.view',
  /** Implied by every other section permission. */
  issueCreate: 'issue.create',
  issueEdit: 'issue.edit',
  issueComment: 'issue.comment',
  /** Change issue status: move issues between statuses. */
  issueMove: 'issue.move',
  issueAssignSelf: 'issue.assign.self',
  issueAssignOthers: 'issue.assign.others',
  issueDelete: 'issue.delete',
  sectionSettingsEdit: 'section.settings.edit',
  categoriesManage: 'section.categories.manage',
  /** Reorder, rename, recolour and remove statuses. */
  statusesManage: 'section.statuses.manage',
  /** Open the audit log of the section. */
  sectionAuditView: 'section.audit.view',
  /** Manage the roles of the section and who has them. */
  membersManage: 'section.members.manage',
  // Workspace-scope permissions (workspace roles).
  /** See every section (read-only unless a section role says more). Implied by every other workspace.sections.* permission. */
  workspaceSectionsView: 'workspace.sections.view',
  workspaceSectionsCreate: 'workspace.sections.create',
  /** Configure any section: settings, statuses, categories, roles and members (not issue work). */
  workspaceSectionsEdit: 'workspace.sections.edit',
  workspaceSectionsDelete: 'workspace.sections.delete',
  workspaceSectionsAudit: 'workspace.sections.audit.view',
  /** Implied by every other workspace.members.* permission. */
  workspaceMembersView: 'workspace.members.view',
  workspaceMembersCreate: 'workspace.members.create',
  workspaceMembersEdit: 'workspace.members.edit',
  workspaceMembersDeactivate: 'workspace.members.deactivate',
  workspaceMembersAssignRoles: 'workspace.members.roles.assign',
  workspaceMembersInvite: 'workspace.members.invite',
  workspaceMembersRemove: 'workspace.members.remove',
  /** Opens the workspace settings page and edits the General tab. */
  workspaceSettingsEdit: 'workspace.settings.edit',
  /** Creates, edits and deletes workspace roles. */
  workspaceRolesManage: 'workspace.settings.roles',
} as const;

export type PermissionKey = (typeof PERMISSION)[keyof typeof PERMISSION];

/**
 * Hides or disables UI the user may not use. This is a convenience only: the backend
 * checks every request again and is the real enforcement.
 */
export function hasPermission(granted: readonly string[], key: PermissionKey): boolean {
  return granted.includes(key);
}

/**
 * Permissions that are switched on by others: `View members` comes with every other member permission,
 * and `View all sections` with every other workspace section permission (the backend applies the same
 * rules when it saves a role).
 */
const IMPLIED: Record<string, (key: string) => boolean> = {
  [PERMISSION.workspaceMembersView]: (key) => key.startsWith('workspace.members.'),
  [PERMISSION.workspaceSectionsView]: (key) => key.startsWith('workspace.sections.'),
};

/** Keys that are on only because another enabled permission implies them. */
export function lockedKeys(enabled: readonly string[]): Set<string> {
  const locked = new Set<string>();
  for (const [implied, isImpliedBy] of Object.entries(IMPLIED)) {
    if (enabled.some((key) => key !== implied && isImpliedBy(key))) locked.add(implied);
  }
  return locked;
}

/** Adds the permissions that others imply. The API applies the same rule when it saves a role. */
export function withImplied(enabled: readonly string[]): string[] {
  return [...new Set([...enabled, ...lockedKeys(enabled)])];
}
