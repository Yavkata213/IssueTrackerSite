// The one place that knows the URLs of the app. Links and redirects use these builders;
// route patterns are used only by the router in App.tsx.

export type SettingsTab = 'general' | 'members' | 'category' | 'audit';
export type WorkspaceSettingsTab = 'general' | 'roles' | 'members';

export const paths = {
  home: '/',
  inbox: '/inbox',
  inboxSettings: '/inbox/settings',
  assigned: '/assigned',
  presets: '/presets',
  auditLog: '/audit-log',
  workspaceSettings: '/workspace-settings',
  signIn: '/sign-in',
  signUp: '/sign-up',
  forgotPassword: '/forgot-password',
  verifyEmail: (token: string) => `/verify-email/${encodeURIComponent(token)}`,
  resetPassword: (token: string) => `/reset-password/${encodeURIComponent(token)}`,
  invitation: (token: string) => `/invitations/${encodeURIComponent(token)}`,
  workspaceSettingsTab: (tab?: WorkspaceSettingsTab) =>
    `/workspace-settings${tab && tab !== 'general' ? `?tab=${tab}` : ''}`,
  /** Path segments built from data are always encoded. */
  section: (key: string) => `/sections/${encodeURIComponent(key)}`,
  /** A preset of the user's own. */
  preset: (presetId: string) => `/presets/${encodeURIComponent(presetId)}`,
  /** The link a preset is shared with. */
  sharedPreset: (shareToken: string) => `/presets/shared/${encodeURIComponent(shareToken)}`,
  /** Full page of an issue; `issueKey` looks like `IT-142`. */
  issue: (issueKey: string) => `/issues/${encodeURIComponent(issueKey)}`,
  /** The board or table of a section with the issue panel open. */
  sectionIssue: (key: string, issueKey: string, view?: string) =>
    `/sections/${encodeURIComponent(key)}?${view ? `view=${encodeURIComponent(view)}&` : ''}issue=${encodeURIComponent(issueKey)}`,
  sectionSettings: (key: string, tab?: SettingsTab) =>
    `/sections/${encodeURIComponent(key)}/settings${tab && tab !== 'general' ? `?tab=${tab}` : ''}`,
} as const;

export const routePatterns = {
  section: '/sections/:key',
  sectionSettings: '/sections/:key/settings',
  issue: '/issues/:issueKey',
  preset: '/presets/:presetId',
  sharedPreset: '/presets/shared/:token',
  resetPassword: '/reset-password/:token',
  verifyEmail: '/verify-email/:token',
  invitation: '/invitations/:token',
} as const;
