import type { IssueListItem, Priority } from '../../types';
import { isOverdue } from '../../utils/dates';

export interface IssueFilterState {
  search: string;
  onlyMine: boolean;
  overdueOnly: boolean;
  /** Only issues assigned to any of these people; empty means everyone. */
  assigneeIds: string[];
  /** Only these priorities; empty means all. */
  priorities: Priority[];
  /** Only issues with any of these categories; empty means all. */
  categoryIds: string[];
  /** Leaves out completed issues (a section board shows them by default). */
  hideDone: boolean;
}

export const EMPTY_FILTERS: IssueFilterState = {
  search: '',
  onlyMine: false,
  overdueOnly: false,
  assigneeIds: [],
  priorities: [],
  categoryIds: [],
  hideDone: false,
};

/** How many of the choices of the Filter dialog are set (shown on the Filter button). */
export function countDialogFilters(filters: IssueFilterState): number {
  return (
    (filters.assigneeIds.length > 0 ? 1 : 0) +
    (filters.priorities.length > 0 ? 1 : 0) +
    (filters.categoryIds.length > 0 ? 1 : 0) +
    (filters.hideDone ? 1 : 0)
  );
}

/** Display id of an issue: section key + number, e.g. `IT-152`. */
export function formatIssueId(sectionKey: string, number: number): string {
  return `${sectionKey}-${number}`;
}

export function filterIssues(
  issues: IssueListItem[],
  filters: IssueFilterState,
  sectionKey: string,
  currentUserId: string,
): IssueListItem[] {
  const query = filters.search.trim().toLowerCase();
  return issues.filter((issue) => {
    if (filters.onlyMine && !issue.assigneeIds.includes(currentUserId)) return false;
    if (filters.overdueOnly && !isOverdue(issue)) return false;
    if (filters.hideDone && issue.completedAt) return false;
    if (filters.assigneeIds.length > 0 && !issue.assigneeIds.some((id) => filters.assigneeIds.includes(id))) return false;
    if (filters.priorities.length > 0 && !filters.priorities.includes(issue.priority)) return false;
    if (filters.categoryIds.length > 0 && !issue.categoryIds.some((id) => filters.categoryIds.includes(id))) return false;
    if (query) {
      const id = formatIssueId(sectionKey, issue.number).toLowerCase();
      if (!issue.title.toLowerCase().includes(query) && !id.includes(query)) return false;
    }
    return true;
  });
}
