// The inbox: notifications are written by the server when issues change.

import type { InboxPage, InboxTab, NotificationSetting, NotificationSettingChange } from '../types';
import { serverRequest } from './serverSession';
import { workspaceUrl } from './urls';

/** GET /workspaces/{workspaceId}/inbox?tab&before&limit: newest first. */
export async function getInbox(workspaceId: string, tab: InboxTab, before?: string): Promise<InboxPage> {
  const query = new URLSearchParams({ tab });
  if (before) query.set('before', before);
  return serverRequest<InboxPage>({ method: 'get', url: `${workspaceUrl(workspaceId)}/inbox?${query.toString()}` });
}

/** GET /workspaces/{workspaceId}/inbox/new-count: what the sidebar badge shows. */
export async function getNewNotificationCount(workspaceId: string): Promise<number> {
  const body = await serverRequest<{ count: number }>({ method: 'get', url: `${workspaceUrl(workspaceId)}/inbox/new-count` });
  return body.count;
}

/**
 * GET /workspaces/{workspaceId}/inbox/settings: every notification type. The inbox is on until switched off (except
 * the 30 days and custom reminders), email is off until switched on.
 */
export async function getNotificationSettings(workspaceId: string): Promise<NotificationSetting[]> {
  const body = await serverRequest<{ types: NotificationSetting[] }>({
    method: 'get',
    url: `${workspaceUrl(workspaceId)}/inbox/settings`,
  });
  return body.types;
}

/** PUT /workspaces/{workspaceId}/inbox/settings: changes the given types only; answers with all of them. */
export async function saveNotificationSettings(
  workspaceId: string,
  changes: NotificationSettingChange[],
): Promise<NotificationSetting[]> {
  const body = await serverRequest<{ types: NotificationSetting[] }>({
    method: 'put',
    url: `${workspaceUrl(workspaceId)}/inbox/settings`,
    data: { types: changes },
  });
  return body.types;
}

/** POST /workspaces/{workspaceId}/inbox/read: the notifications the person has seen. */
export async function markNotificationsRead(workspaceId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  return serverRequest({ method: 'post', url: `${workspaceUrl(workspaceId)}/inbox/read`, data: { ids } });
}
