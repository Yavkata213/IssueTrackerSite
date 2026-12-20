import type { IssueListItem, PresetGroupBy, Section, Status, User } from '../../types';
import { daysUntil } from '../../utils/dates';
import { PRIORITY_ORDER, PRIORITY_TITLES } from '../../utils/priorities';

/** One column of a workspace-wide board. */
export interface IssueGroup {
  id: string;
  title: string;
  color: string | null;
  issues: IssueListItem[];
}

export const GROUP_BY_LABELS: Record<PresetGroupBy, string> = {
  priority: 'Priority',
  dueDate: 'Due date',
  section: 'Section',
  assignee: 'Assignee',
  status: 'Status',
};

/** Grouping that means "no grouping" in a select; stored as null. */
export const NO_GROUPING = 'none';
export type GroupChoice = PresetGroupBy | typeof NO_GROUPING;

const PRIORITIES =PRIORITY_ORDER.map((value) => ({ value, title: PRIORITY_TITLES[value] }));

const WEEK_DAYS = 7;

type DueBucket = 'overdue' | 'today' | 'week' | 'later' | 'none' | 'done';

const DUE_BUCKETS: { id: DueBucket; title: string }[] = [
  { id: 'overdue', title: 'Overdue' },
  { id: 'today', title: 'Today' },
  { id: 'week', title: 'Next 7 days' },
  { id: 'later', title: 'Later' },
  { id: 'none', title: 'No due date' },
];

function dueBucketOf(issue: IssueListItem): DueBucket {
  if (issue.completedAt) return 'done';
  if (!issue.dueDate) return 'none';
  const days = daysUntil(issue.dueDate);
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  return days <= WEEK_DAYS ? 'week' : 'later';
}

function withIssues(groups: IssueGroup[]): IssueGroup[] {
  return groups.filter((group) => group.issues.length > 0);
}

/**
 * Splits the issues into the columns of the board. Priority, due date, section and assignee show only the columns
 * that have issues (these boards are read-only, so an empty column is no drop target and only takes room; with many
 * members or sections it would be a long row of nothing). Status keeps all its columns: they are the section's own.
 * Completed issues, when they are shown, go to their own "Done" column under due date, because a finished issue is
 * not "overdue".
 */
export function groupIssues(
  issues: IssueListItem[],
  groupBy: PresetGroupBy | null,
  sections: Section[],
  members: User[],
  statuses: Status[],
): IssueGroup[] {
  if (groupBy === 'priority') {
    return withIssues(
      PRIORITIES.map(({ value, title }) => ({
        id: value,
        title,
        color: null,
        issues: issues.filter((issue) => issue.priority === value),
      })),
    );
  }

  if (groupBy === 'dueDate') {
    const columns = DUE_BUCKETS.map(({ id, title }) => ({
      id,
      title,
      color: null,
      issues: issues.filter((issue) => dueBucketOf(issue) === id),
    }));
    const done = issues.filter((issue) => dueBucketOf(issue) === 'done');
    return withIssues([...columns, { id: 'done', title: 'Done', color: null, issues: done }]);
  }

  if (groupBy === 'section') {
    return withIssues(
      sections.map((section) => ({
        id: section.id,
        title: section.name,
        color: null,
        issues: issues.filter((issue) => issue.sectionId === section.id),
      })),
    );
  }

  if (groupBy === 'assignee') {
    const people = members.map((user) => ({
      id: user.id,
      title: user.displayName,
      color: null,
      issues: issues.filter((issue) => issue.assigneeIds.includes(user.id)),
    }));
    const unassigned = issues.filter((issue) => issue.assigneeIds.length === 0);
    return withIssues([...people, { id: 'unassigned', title: 'Unassigned', color: null, issues: unassigned }]);
  }

  if (groupBy === 'status' && sections.length === 1) {
    // Statuses belong to one section, so these columns only exist while exactly one section is shown.
    return [...statuses]
      .sort((first, second) => first.position - second.position)
      .map((status) => ({
        id: status.id,
        title: status.name,
        color: status.color,
        issues: issues.filter((issue) => issue.statusId === status.id),
      }));
  }

  return [{ id: 'all', title: 'Issues', color: null, issues }];
}
