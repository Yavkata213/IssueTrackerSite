import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { FilterButton, SearchField, SelectButton, ToggleChip } from '../../components/common';
import type { SelectOption } from '../../components/common';
import type { PresetFilters, PresetGroupBy } from '../../types';
import { isOnlyMe } from '../presets/presetSummary';
import { GROUP_BY_LABELS, NO_GROUPING } from './groups';
import type { GroupChoice } from './groups';

const ALL_GROUP_OPTIONS: SelectOption<GroupChoice>[] = [
  ...(Object.keys(GROUP_BY_LABELS) as PresetGroupBy[]).map((value) => ({ value, label: GROUP_BY_LABELS[value] })),
  { value: NO_GROUPING, label: 'None' },
];

interface WorkspaceToolbarProps {
  filters: PresetFilters;
  onFiltersChange: (filters: PresetFilters) => void;
  groupBy: PresetGroupBy | null;
  onGroupByChange: (groupBy: PresetGroupBy | null) => void;
  /** The signed-in user, for the "Only my issues" chip. */
  currentUserId: string;
  /** Hides "Only my issues" where the page already shows only the person's issues. */
  hideOnlyMine?: boolean;
  /** How many of the advanced filters (sections, priorities, done issues) are set; shown on the Filter button. */
  advancedCount: number;
  onOpenFilter: () => void;
  /** Buttons at the right end of the toolbar (Share, Save changes). */
  actions?: ReactNode;
}

/** The toolbar of the workspace-wide boards; looks like the one of a section board. */
export function WorkspaceToolbar({
  filters,
  onFiltersChange,
  groupBy,
  onGroupByChange,
  currentUserId,
  hideOnlyMine = false,
  advancedCount,
  onOpenFilter,
  actions,
}: WorkspaceToolbarProps) {
  const onlyMine = isOnlyMe(filters, currentUserId);
  // Statuses belong to one section, so grouping by status is offered only while exactly one section is chosen.
  const groupOptions = ALL_GROUP_OPTIONS.filter((option) => option.value !== 'status' || filters.sectionIds.length === 1);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <SearchField value={filters.search} onChange={(search) => onFiltersChange({ ...filters, search })} />
        {!hideOnlyMine && (
          <ToggleChip
            label="Only my issues"
            active={onlyMine}
            onClick={() => onFiltersChange({ ...filters, assigneeIds: onlyMine ? [] : [currentUserId] })}
          />
        )}
        <ToggleChip
          label="Overdue"
          active={filters.overdueOnly}
          tone="error"
          onClick={() => onFiltersChange({ ...filters, overdueOnly: !filters.overdueOnly })}
        />
        <FilterButton count={advancedCount} onClick={onOpenFilter} />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <SelectButton
          label="Group by"
          value={groupBy ?? NO_GROUPING}
          options={groupOptions}
          onChange={(value) => onGroupByChange(value === NO_GROUPING ? null : value)}
        />
        {actions}
      </Box>
    </Box>
  );
}
