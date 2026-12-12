import type { AppNotification, NotificationType } from '../../types';

const ACTIONS: Record<NotificationType, string> = {
  ASSIGNED: 'assigned you to an issue',
  UNASSIGNED: 'removed you from an issue',
  COMPLETED: 'completed an issue assigned to you',
  COMMENTED: 'commented on an issue assigned to you',
  REPLIED: 'replied to your comment',
};

/** Names and explanations of the types on the settings page, in the order they are shown. */
export const SETTING_TEXTS: { type: NotificationType; title: string; description: string }[] = [
  { type: 'ASSIGNED', title: 'Assigned to an issue', description: 'Someone assigns you to an issue.' },
  { type: 'UNASSIGNED', title: 'Removed from an issue', description: 'Someone takes you off an issue.' },
  { type: 'COMPLETED', title: 'Issue completed', description: 'Someone completes an issue you are assigned to.' },
  { type: 'COMMENTED', title: 'New comment', description: 'Someone comments on an issue you are assigned to.' },
  { type: 'REPLIED', title: 'Reply to your comment', description: 'Someone answers a comment you wrote.' },
];

/** The sentence of a notification: who did what. */
export function describe(notification: AppNotification): string {
  const who = notification.actor?.displayName ?? 'Someone';
  return `${who} ${ACTIONS[notification.type]}`;
}
