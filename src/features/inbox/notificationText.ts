import type { AppNotification, DueNotificationType, NotificationType } from '../../types';

const ACTIONS: Record<Exclude<NotificationType, DueNotificationType>, string> = {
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

/** The due-date reminders on the settings page. The custom one has a number of days the person chooses. */
export const DUE_SETTING_TEXTS: { type: DueNotificationType; title: string; description: string }[] = [
  { type: 'DUE_IN_30', title: '30 days before', description: 'An issue you are assigned to is due within 30 days.' },
  { type: 'DUE_IN_7', title: '7 days before', description: 'An issue you are assigned to is due within 7 days.' },
  { type: 'DUE_IN_1', title: '1 day before', description: 'An issue you are assigned to is due tomorrow.' },
  { type: 'DUE_IN_CUSTOM', title: 'Your own reminder', description: 'Choose how many days before the due date.' },
  { type: 'OVERDUE', title: 'Overdue', description: 'An issue you are assigned to is past its due date.' },
];

/** The sentence of a notification: who did what, or what the due date is. */
export function describe(notification: AppNotification): string {
  if (notification.type === 'OVERDUE') return 'An issue assigned to you is overdue';
  if (isDueType(notification.type)) {
    return `An issue assigned to you is due ${when(notification.daysLeft ?? 0)}`;
  }
  const who = notification.actor?.displayName ?? 'Someone';
  return `${who} ${ACTIONS[notification.type]}`;
}

const DUE_TYPES: readonly NotificationType[] = DUE_SETTING_TEXTS.map((entry) => entry.type);

function isDueType(type: NotificationType): type is DueNotificationType {
  return DUE_TYPES.includes(type);
}

function when(daysLeft: number): string {
  if (daysLeft <= 0) return 'today';
  if (daysLeft === 1) return 'tomorrow';
  return `in ${daysLeft} days`;
}
