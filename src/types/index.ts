// Entity types, aligned with docs/schema.sql (camelCase field names).

type Uuid = string;
/** ISO date, `YYYY-MM-DD` (schema: date). */
export type IsoDate = string;
/** ISO timestamp (schema: timestamp, always UTC). */
export type IsoTimestamp = string;

/**
 * Rich text as the editor stores it (ProseMirror JSON). Never HTML: the UI renders it only
 * through the editor schema, so no markup from the backend reaches the page.
 */
export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
}
export type RichTextDoc = RichTextNode & { type: 'doc' };

export type Priority = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
type RoleScope = 'WORKSPACE' | 'SECTION';
type MemberStatus = 'ACTIVE' | 'DEACTIVATED';
/** A row of the members table: a member, or a person who was invited and has not joined yet. */
export type MemberRowStatus = MemberStatus | 'INVITED';
type PresetViewType = 'BOARD' | 'TABLE';

export interface User {
  id: Uuid;
  email: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface Workspace {
  id: Uuid;
  name: string;
  slug: string;
  ownerId: Uuid;
  /**
   * Uploaded logo, or null (the UI then shows the first letter of the name). From the real backend this is an API
   * path (`/api/...`) that needs the access token, so it is fetched, not used as an `<img src>` (see `useFileUrl`).
   */
  logoUrl: string | null;
  /** WORKSPACE-scope role given to new members. */
  defaultRoleId: Uuid | null;
}

export interface Permission {
  id: Uuid;
  key: string;
  /** Label shown in the role editor, e.g. `Edit issues`. */
  name: string;
  scope: RoleScope;
  /** Heading the role editor groups the permission under, e.g. `Issues`. The catalog arrives in display order. */
  category: string;
  description: string | null;
}

interface Role {
  id: Uuid;
  workspaceId: Uuid;
  scope: RoleScope;
  /** The section a SECTION role belongs to (every section has its own roles); null for a WORKSPACE role. */
  sectionId: Uuid | null;
  name: string;
  description: string | null;
  isSystem: boolean;
}

export interface Section {
  id: Uuid;
  workspaceId: Uuid;
  name: string;
  /** 2 to 5 capital letters, unique per workspace. */
  key: string;
  /** Material icon name from the fixed allowlist, e.g. `laptop`. */
  icon: string;
  description: string | null;
  /**
   * The section's built-in `Member` role. Whoever can see the section but has no section role of their
   * own has its permissions there.
   */
  defaultRoleId: Uuid | null;
}

export interface Status {
  id: Uuid;
  workspaceId: Uuid;
  sectionId: Uuid;
  name: string;
  color: string | null;
  position: number;
}

export interface Category {
  id: Uuid;
  workspaceId: Uuid;
  sectionId: Uuid;
  name: string;
  description: string | null;
  color: string | null;
  /** Show the category chip on board cards. */
  showOnCards: boolean;
  /** Hidden from new issues; existing issues keep it. */
  isArchived: boolean;
}

interface Issue {
  id: Uuid;
  workspaceId: Uuid;
  sectionId: Uuid;
  /** Shown as `<section key>-<number>`. */
  number: number;
  title: string;
  /** Editor document (schema: jsonb). Images in it refer to attachments by id. */
  description: RichTextDoc | null;
  statusId: Uuid;
  priority: Priority;
  effortHours: number | null;
  dueDate: IsoDate | null;
  /** Order inside a status column. */
  boardPosition: number;
  createdBy: Uuid | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
  /** Done flag: independent of status. */
  completedAt: IsoTimestamp | null;
  completedBy: Uuid | null;
}

/** Issue as the board and table need it: with its category and assignee ids joined in. */
export interface IssueListItem extends Issue {
  categoryIds: Uuid[];
  assigneeIds: Uuid[];
}

/** What a preset (and the workspace-wide issue list) filters by. Empty lists and text mean "no restriction". */
export interface PresetFilters {
  /** Empty: every section the user sees. */
  sectionIds: Uuid[];
  assigneeIds: Uuid[];
  priorities: Priority[];
  search: string;
  overdueOnly: boolean;
  /** Completed issues are hidden unless this is set. */
  includeDone: boolean;
  /** With `includeDone`: only issues completed in the last 7, 30 or 90 days; null shows all of them. */
  doneWithinDays: DoneWindow | null;
}

/** The choices of the completed-issues window, in days. */
export type DoneWindow = 7 | 30 | 90;

export type PresetGroupBy = 'priority' | 'dueDate' | 'section' | 'assignee' | 'status';

export interface Preset {
  id: Uuid;
  workspaceId: Uuid;
  ownerId: Uuid;
  name: string;
  filters: PresetFilters;
  viewType: PresetViewType;
  groupBy: PresetGroupBy | null;
  /** Part of the share link: any member of the workspace who has it can open the preset. */
  shareToken: Uuid;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

/** What a preset (or "Assigned to you") shows: issues from several sections, with what their cards need. */
export interface WorkspaceIssues {
  /** The sections that were searched (the ones the user sees and the filters allow). */
  sections: Section[];
  /** The statuses of those sections, for grouping by status when one section is chosen. */
  statuses: Status[];
  categories: Category[];
  /** People assigned to the returned issues. */
  members: User[];
  issues: IssueListItem[];
  /** The cursor of the next slice; null when this was the last one. */
  nextAfter: Uuid | null;
}

/** The notices the clock sends: reminders before the due date, and the overdue notice. No person causes them. */
export type DueNotificationType = 'DUE_IN_30' | 'DUE_IN_7' | 'DUE_IN_1' | 'DUE_IN_CUSTOM' | 'OVERDUE';
export type NotificationType = 'ASSIGNED' | 'UNASSIGNED' | 'COMPLETED' | 'COMMENTED' | 'REPLIED' | DueNotificationType;
export type InboxTab = 'ALL' | 'ASSIGNED' | 'COMMENTS';

/** One line of the inbox. `readAt` is null until the person has seen it. */
export interface AppNotification {
  id: Uuid;
  type: NotificationType;
  /** Null when the account no longer exists. */
  actor: User | null;
  issue: { id: Uuid; sectionId: Uuid; sectionKey: string; sectionName: string; number: number; title: string };
  createdAt: IsoTimestamp;
  readAt: IsoTimestamp | null;
  /** Only for the due-date types: the due date (YYYY-MM-DD) and the days left when it was sent (negative: overdue). */
  dueDate: string | null;
  daysLeft: number | null;
}

/** Whether one type of notification reaches the person's inbox (on by default) and email (off by default) in a workspace. */
export interface NotificationSetting {
  type: NotificationType;
  inApp: boolean;
  email: boolean;
  /** Only for DUE_IN_CUSTOM: the days before the due date (1 to 365). */
  days: number | null;
}

/** A change of one type: a channel that is left out stays as it is. */
export type NotificationSettingChange = { type: NotificationType } & Partial<Pick<NotificationSetting, 'inApp' | 'email'>> & {
  days?: number;
};

export interface InboxPage {
  notifications: AppNotification[];
  /** Pass as `before` to load the next (older) page; null at the end. */
  nextBefore: Uuid | null;
}

/** One line of the workspace audit log. `details` is JSON text with short values about what changed, or null. */
export interface AuditEntry {
  id: number;
  actorId: Uuid | null;
  /** Null when the account no longer exists. */
  actorName: string | null;
  /** For example `role.updated`, `invitation.created`. */
  action: string;
  targetType: string;
  targetId: Uuid | null;
  details: string | null;
  createdAt: IsoTimestamp;
}

/** One line of the audit log of a section. The values are JSON text with short values, or null. */
export interface SectionAuditEntry {
  id: number;
  actorId: Uuid | null;
  /** Null when the account no longer exists. */
  actorName: string | null;
  /** For example `status.updated`, `issue.created`. */
  action: string;
  entityType: string;
  entityId: Uuid | null;
  /** The changed field, when the entry is about one value. */
  field: string | null;
  oldValue: string | null;
  newValue: string | null;
  createdAt: IsoTimestamp;
}

/** A page of an audit log, newest first. */
export interface AuditPage<T> {
  entries: T[];
  /** Pass as `before` to load the next (older) page; null at the end. */
  nextBefore: number | null;
}

// ---------------------------------------------------------------------
// View models returned by the API layer (not tables).
// ---------------------------------------------------------------------

export interface WorkspaceSummary extends Workspace {
  memberCount: number;
  /** Name of the current user's workspace role. */
  roleName: string;
  /** Workspace permission keys of the current user. The UI hides what is not allowed. */
  permissions: string[];
}

export interface SidebarSection extends Section {
  pinned: boolean;
  /** Name of the current user's role in this section. */
  roleName: string;
}

/** A role with what the role editor needs: its permissions and how many members have it
 * (in the section for section roles, in the workspace for workspace roles). */
/** What the role forms send to create or replace a role. */
export interface RoleInput {
  name: string;
  description: string;
  /** Keys from the permission catalog of the role's scope. */
  permissionKeys: string[];
}

export interface RoleDetail extends Role {
  memberCount: number;
  /** Keys of the permissions the role grants. */
  permissionKeys: string[];
}

/** A category with the number of issues of the section that use it. */
export interface CategoryDetail extends Category {
  issueCount: number;
}

/** Everything the section settings page shows, for all three tabs. */
export interface SectionSettingsData {
  section: Section;
  /** Permission keys the current user has in this section. */
  permissions: string[];
  roles: RoleDetail[];
  /** Section-scope permissions a role can grant. */
  permissionCatalog: Permission[];
  categories: CategoryDetail[];
}

export interface SectionBoardData {
  section: Section;
  /** Name of the current user's role in this section. */
  sectionRoleName: string;
  /** Permission keys the current user has in this section. The UI hides what is not allowed. */
  permissions: string[];
  statuses: Status[];
  categories: Category[];
  members: User[];
  issues: IssueListItem[];
}

/** A person in the list of a role ("View members"): since when they have the role in the section, or joined the workspace. */
export interface RoleMember {
  user: User;
  addedAt: IsoTimestamp;
}

// ---- Issue page and panel ----------------------------------------------

/**
 * A file of an issue. `downloadUrl` is the API path of its bytes (`/api/...`), which needs the access token. For a
 * picture of the text the API layer swaps it for an object URL (`blob:`) before the page sees it.
 */
export interface Attachment {
  id: Uuid;
  workspaceId: Uuid;
  issueId: Uuid;
  uploadedBy: Uuid | null;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  /** Image placed in the description (shown in the text) instead of as a file card. */
  isInline: boolean;
  createdAt: IsoTimestamp;
  downloadUrl: string;
}

export interface IssueComment {
  id: Uuid;
  issueId: Uuid;
  /** Null for a deleted comment. */
  author: User | null;
  /** The comment this one answers; replies are one level deep. */
  parentCommentId: Uuid | null;
  /** Plain text; empty for a deleted comment. */
  body: string;
  createdAt: IsoTimestamp;
  editedAt: IsoTimestamp | null;
  /** Set when the comment was deleted but has replies: it stays as "Comment deleted". */
  deletedAt: IsoTimestamp | null;
}

/** One line of the Activity log: who was (un)assigned by whom. */
export interface ActivityEntry {
  id: string;
  event: 'ASSIGNED' | 'UNASSIGNED';
  user: User;
  actor: User | null;
  createdAt: IsoTimestamp;
}

/** Everything the issue page and the side panel show. */
export interface IssueDetailData {
  issue: Issue;
  /** Section the issue belongs to; its key builds the id (`IT-142`). */
  section: Section;
  /** Permission keys the current user has in the section. */
  permissions: string[];
  statuses: Status[];
  /** Categories of the section that can be picked (archived ones only if the issue has them). */
  categories: Category[];
  categoryIds: Uuid[];
  /** People who can be assigned: the members of the section. */
  assignableUsers: User[];
  assigneeIds: Uuid[];
  createdBy: User | null;
  attachments: Attachment[];
  comments: IssueComment[];
  activity: ActivityEntry[];
}

/** Fields of an issue that can be changed from the page. Only the given fields are written. */
export interface IssuePatch {
  title?: string;
  description?: RichTextDoc | null;
  statusId?: Uuid;
  priority?: Priority;
  categoryIds?: Uuid[];
  assigneeIds?: Uuid[];
  effortHours?: number | null;
  dueDate?: IsoDate | null;
}

// ---- Accounts and invitations -------------------------------------------

/** What the members table knows about a pending invitation. */
export interface InvitationInfo {
  id: Uuid;
  email: string;
  invitedByName: string | null;
  expiresAt: IsoTimestamp;
  /** True when the link ran out before it was used. */
  expired: boolean;
}

/**
 * What the invitation page may show to whoever holds the link: enough to decide, no more.
 * `accountExists` tells the page whether to ask for a new password or for a sign-in.
 */
export interface InvitationPreview {
  email: string;
  workspaceName: string;
  workspaceLogoUrl: string | null;
  invitedByName: string | null;
  roleName: string;
  accountExists: boolean;
}

/** An open invitation sent to the signed-in person's own email (shown when they have no workspace). */
export interface MyInvitation {
  id: Uuid;
  workspaceName: string;
  workspaceLogoUrl: string | null;
  invitedByName: string | null;
  roleName: string;
  expiresAt: IsoTimestamp;
}

/** Result of sending an invitation. The link is emailed and never returned. */
export interface InvitationSent {
  invitation: InvitationInfo;
}

// ---- Workspace settings -------------------------------------------------

/** A section role a member has, shown as a chip: "<section name> <role name>". */
interface MemberSectionRole {
  sectionId: Uuid;
  sectionName: string;
  roleName: string;
}

/** One row of the members table: the user, the workspace membership and the section roles. */
export interface WorkspaceMember {
  user: User;
  roleId: Uuid;
  roleName: string;
  status: MemberRowStatus;
  /** Set on rows with status `INVITED`; then `user` only carries the email. */
  invitation: InvitationInfo | null;
  joinedAt: IsoTimestamp;
  /** Last request in THIS workspace (workspace_members.last_active_at); null = never. */
  lastActiveAt: IsoTimestamp | null;
  sectionRoles: MemberSectionRole[];
}

export type MemberSort = 'name' | 'lastActive' | 'joined';
export type MemberStatusFilter = 'ALL' | MemberRowStatus;

/** Query of the members table. Filtering, sorting and paging happen on the server. */
export interface WorkspaceMemberQuery {
  search: string;
  /** Workspace role id, or null for every role. */
  roleId: Uuid | null;
  /** Section id, or null for every section. */
  sectionId: Uuid | null;
  status: MemberStatusFilter;
  sort: MemberSort;
  /** Starts at 0. */
  page: number;
  pageSize: number;
}

export interface WorkspaceMemberPage {
  items: WorkspaceMember[];
  /** Rows that match the query, over all pages. */
  total: number;
  /** Tab counters: not affected by the filters. */
  counts: { all: number; active: number; invited: number; deactivated: number };
}

/** Everything the General and Roles tabs of the workspace settings need. */
export interface WorkspaceSettingsData {
  workspace: Workspace;
  /** Workspace permission keys of the current user. */
  permissions: string[];
  roles: RoleDetail[];
  /** Workspace-scope permissions a role can grant. */
  permissionCatalog: Permission[];
  /** All sections of the workspace (for the section filter of the members table). */
  sections: Section[];
}

/** Why a version of a description was saved. */
export type DescriptionVersionSource = 'IDLE' | 'CLOSED' | 'BEFORE_RESTORE';

/** One entry of the version history of a description (real backend only). */
export interface DescriptionVersion {
  id: Uuid;
  createdAt: IsoTimestamp;
  /** Null when that account is gone. */
  createdBy: { id: Uuid; displayName: string } | null;
  source: DescriptionVersionSource;
}

export interface DescriptionVersionPage {
  versions: DescriptionVersion[];
  /** Goes into the next request as `before`; null at the end of the history. */
  nextBefore: IsoTimestamp | null;
}

export interface DescriptionVersionDetail extends DescriptionVersion {
  /** The text as it was; pictures by attachment id. */
  content: RichTextDoc;
}

/** One hit of the quick issue search (the "Jump to" dialog). `key` looks like `IT-142`. */
export interface IssueSearchResult {
  id: Uuid;
  key: string;
  title: string;
  sectionName: string;
  done: boolean;
}

/** A workspace its owner deleted and can restore until `purgeAt`, when it is deleted for good. */
export interface DeletedWorkspace {
  id: string;
  name: string;
  slug: string;
  deletedAt: IsoTimestamp;
  purgeAt: IsoTimestamp;
}

/** A section the workspace owner deleted and can restore until `purgeAt`. */
export interface DeletedSection {
  id: string;
  name: string;
  key: string;
  icon: string;
  deletedAt: IsoTimestamp;
  purgeAt: IsoTimestamp;
}
