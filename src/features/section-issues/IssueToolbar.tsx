import Box from '@mui/material/Box';
import { FilterButton, SearchField, SelectButton, ToggleChip } from '../../components/common';
import type { SelectOption } from '../../components/common';
import type { PresetGroupBy, Status } from '../../types';
import { GROUP_BY_LABELS, NO_GROUPING } from '../workspace-issues/groups';
import type { GroupChoice } from '../workspace-issues/groups';
import type { IssueFilterState } from './filters';
import { HiddenStatusesButton } from './HiddenStatusesButton';

export type IssueView = 'board' | 'table';
/** The grouping of a section: the same choices as a preset, except "Section" (one section only); null is none. */
export type GroupBy = Exclude<PresetGroupBy, 'section'> | null;

const VIEW_OPTIONS: SelectOption<IssueView>[] = [
  { value: 'board', label: 'Board' },
  { value: 'table', label: 'Table' },
];

const GROUP_BY_OPTIONS: SelectOption<GroupChoice>[] = [
  ...(Object.keys(GROUP_BY_LABELS) as PresetGroupBy[])
    .filter((value) => value !== 'section')
    .map((value) => ({ value, label: GROUP_BY_LABELS[value] })),
  { value: NO_GROUPING, label: 'None' },
];

interface IssueToolbarProps {
  filters: IssueFilterState;
  onFiltersChange: (filters: IssueFilterState) => void;
  overdueCount: number;
  /** How many choices of the Filter dialog are set. */
  dialogFilterCount: number;
  onOpenFilter: () => void;
  view: IssueView;
  onViewChange: (view: IssueView) => void;
  groupBy: GroupBy;
  onGroupByChange: (groupBy: GroupBy) => void;
  /** Statuses this person hid; the button shows while the grouping is by status and there are some. */
  hiddenStatuses: Status[];
  onShowStatus: (statusId: string) => void;
  onShowAllStatuses: () => void;
}

export function IssueToolbar({
  filters,
  onFiltersChange,
  overdueCount,
  dialogFilterCount,
  onOpenFilter,
  view,
  onViewChange,
  groupBy,
  onGroupByChange,
  hiddenStatuses,
  onShowStatus,
  onShowAllStatuses,
}: IssueToolbarProps) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <SearchField value={filters.search} onChange={(search) => onFiltersChange({ ...filters, search })} />
        <ToggleChip
          label="Only my issues"
          active={filters.onlyMine}
          onClick={() => onFiltersChange({ ...filters, onlyMine: !filters.onlyMine })}
        />
        <ToggleChip
          label={`Overdue · ${overdueCount}`}
          active={filters.overdueOnly}
          tone="error"
          onClick={() => onFiltersChange({ ...filters, overdueOnly: !filters.overdueOnly })}
        />
        <FilterButton count={dialogFilterCount} onClick={onOpenFilter} />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        {groupBy === 'status' && hiddenStatuses.length > 0 && (
          <HiddenStatusesButton hidden={hiddenStatuses} onShow={onShowStatus} onShowAll={onShowAllStatuses} />
        )}
        <SelectButton label="View" value={view} options={VIEW_OPTIONS} onChange={onViewChange} />
        <SelectButton
          label="Group by"
          value={groupBy ?? NO_GROUPING}
          options={GROUP_BY_OPTIONS}
          onChange={(value) => onGroupByChange(value === NO_GROUPING || value === 'section' ? null : value)}
        />
      </Box>
    </Box>
  );
}
