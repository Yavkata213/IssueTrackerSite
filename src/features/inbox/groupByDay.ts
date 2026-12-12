import type { AppNotification } from '../../types';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const WEEK_DAYS = 7;

export interface NotificationGroup {
  title: string;
  items: AppNotification[];
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function titleFor(createdAt: string, now: Date): string {
  const days = Math.round((startOfDay(now) - startOfDay(new Date(createdAt))) / MS_PER_DAY);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return days < WEEK_DAYS ? 'This week' : 'Earlier';
}

/** Today, Yesterday, This week and Earlier, in that order; the list is already newest first. Empty groups are left out. */
export function groupByDay(items: AppNotification[], now: Date = new Date()): NotificationGroup[] {
  const groups: NotificationGroup[] = [];
  for (const item of items) {
    const title = titleFor(item.createdAt, now);
    const last = groups[groups.length - 1];
    if (last?.title === title) last.items.push(item);
    else groups.push({ title, items: [item] });
  }
  return groups;
}
