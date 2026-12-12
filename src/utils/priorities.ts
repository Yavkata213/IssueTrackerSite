import type { Priority } from '../types';

/** The priorities from most to least urgent, as lists and filters show them. */
export const PRIORITY_ORDER: Priority[] = ['URGENT', 'HIGH', 'MEDIUM', 'LOW', 'NONE'];

export const PRIORITY_TITLES: Record<Priority, string> = {
  URGENT: 'Urgent',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
  NONE: 'No priority',
};
