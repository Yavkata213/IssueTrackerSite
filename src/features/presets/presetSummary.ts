import { EMPTY_PRESET_FILTERS } from '../../api';
import type { PresetFilters, PresetGroupBy, SidebarSection } from '../../types';
import { PRIORITY_TITLES } from '../../utils/priorities';
import { GROUP_BY_LABELS } from '../workspace-issues/groups';

/** Whether the assignee filter is exactly the given person (the "Only my issues" chip). */
export function isOnlyMe(filters: PresetFilters, userId: string): boolean {
  return filters.assigneeIds.length === 1 && filters.assigneeIds[0] === userId;
}

/** The filters of a preset as short labels for the chips of the list: sections, priorities, the rest. */
export function filterLabels(filters: PresetFilters, sections: SidebarSection[], currentUserId: string): string[] {
  const labels: string[] = [];
  for (const id of filters.sectionIds) {
    const section = sections.find((candidate) => candidate.id === id);
    if (section) labels.push(section.name);
  }
  for (const priority of filters.priorities) labels.push(PRIORITY_TITLES[priority]);
  if (isOnlyMe(filters, currentUserId)) labels.push('Only my issues');
  else if (filters.assigneeIds.length > 0) labels.push(`${filters.assigneeIds.length} people`);
  if (filters.overdueOnly) labels.push('Overdue');
  if (filters.search.trim()) labels.push(`“${filters.search.trim()}”`);
  if (filters.includeDone) {
    labels.push(filters.doneWithinDays ? `Done issues, ${filters.doneWithinDays} days` : 'Done issues shown');
  }
  return labels;
}

export function groupLabel(groupBy: PresetGroupBy | null): string {
  return groupBy ? GROUP_BY_LABELS[groupBy] : 'None';
}

type Setup = { filters: PresetFilters; groupBy: PresetGroupBy | null };

/** The same ids, whatever their order. */
function sameIds(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((id) => second.includes(id));
}

function sameFilters(first: PresetFilters, second: PresetFilters): boolean {
  return (
    sameIds(first.sectionIds, second.sectionIds) &&
    sameIds(first.assigneeIds, second.assigneeIds) &&
    sameIds(first.priorities, second.priorities) &&
    first.search === second.search &&
    first.overdueOnly === second.overdueOnly &&
    first.includeDone === second.includeDone &&
    (first.doneWithinDays ?? null) === (second.doneWithinDays ?? null)
  );
}

/** A preset nobody has set up yet: no filters and no grouping. */
export function isBlank(filters: PresetFilters, groupBy: PresetGroupBy | null): boolean {
  return groupBy === null && sameFilters(filters, EMPTY_PRESET_FILTERS);
}

export function sameSetup(first: Setup, second: Setup): boolean {
  return first.groupBy === second.groupBy && sameFilters(first.filters, second.filters);
}
