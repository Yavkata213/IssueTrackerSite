import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { EMPTY_PRESET_FILTERS } from '../../api';
import { SectionIcon } from '../../components/common';
import { FilterDialogFrame, FilterGroup, PeopleFilterGroup, PriorityFilterGroup } from '../../components/filters';
import type { DoneWindow, PresetFilters, SidebarSection, User } from '../../types';
import { toggled } from '../../utils/lists';

/** The completed-issues window: the choices and how they are written. */
const DONE_WINDOWS: { value: string; days: DoneWindow | null; label: string }[] = [
  { value: '7', days: 7, label: '7 days' },
  { value: '30', days: 30, label: '30 days' },
  { value: '90', days: 90, label: '90 days' },
  { value: 'all', days: null, label: 'All' },
];

interface FilterDialogProps {
  open: boolean;
  filters: PresetFilters;
  /** The sections the user can pick from. */
  sections: SidebarSection[];
  /** The people that can be chosen as assignees; without it the dialog has no assignee choice. */
  assignees?: User[];
  onApply: (filters: PresetFilters) => void;
  onClose: () => void;
}

/**
 * The advanced filter: which sections and assignees to show, which priorities, and whether finished issues are shown.
 * Nothing chosen means "all". The changes apply when the person presses Apply.
 */
export function FilterDialog({ open, filters, sections, assignees, onApply, onClose }: FilterDialogProps) {
  return (
    <FilterDialogFrame
      open={open}
      value={filters}
      // Without an assignee choice (the Assigned page) the assignee is fixed and stays.
      cleared={(draft) => ({
        ...EMPTY_PRESET_FILTERS,
        search: draft.search,
        overdueOnly: draft.overdueOnly,
        assigneeIds: assignees ? [] : draft.assigneeIds,
      })}
      onApply={onApply}
      onClose={onClose}
    >
      {(draft, setDraft) => {
        const allSectionsSelected = sections.length > 0 && sections.every((section) => draft.sectionIds.includes(section.id));
        return (
          <>
            <FilterGroup
              title="Sections"
              allSelected={allSectionsSelected}
              onToggleAll={() =>
                setDraft({ ...draft, sectionIds: allSectionsSelected ? [] : sections.map((section) => section.id) })
              }
            >
              <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                {sections.map((section) => (
                  <FormControlLabel
                    key={section.id}
                    control={
                      <Checkbox
                        size="small"
                        checked={draft.sectionIds.includes(section.id)}
                        onChange={() => setDraft({ ...draft, sectionIds: toggled(draft.sectionIds, section.id) })}
                      />
                    }
                    label={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <SectionIcon name={section.icon} sx={{ fontSize: 18, color: 'text.secondary' }} />
                        {section.name}
                      </Box>
                    }
                  />
                ))}
              </Box>
            </FilterGroup>

            <Divider sx={{ my: 1.5 }} />

            {assignees && (
              <>
                <PeopleFilterGroup
                  title="Assignees"
                  people={assignees}
                  selectedIds={draft.assigneeIds}
                  onChange={(assigneeIds) => setDraft({ ...draft, assigneeIds })}
                />
                <Divider sx={{ my: 1.5 }} />
              </>
            )}

            <PriorityFilterGroup selected={draft.priorities} onChange={(priorities) => setDraft({ ...draft, priorities })} />

            <Divider sx={{ my: 1.5 }} />

            <FilterGroup title="Finished issues">
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={draft.includeDone}
                    onChange={(event) => setDraft({ ...draft, includeDone: event.target.checked })}
                  />
                }
                label="Show done issues"
              />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 0.75 }}>
                Completed within
              </Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                disabled={!draft.includeDone}
                value={DONE_WINDOWS.find((choice) => choice.days === (draft.doneWithinDays ?? null))?.value ?? 'all'}
                onChange={(_event, value: string | null) => {
                  // Pressing the chosen button again would clear the choice: keep it instead.
                  const choice = DONE_WINDOWS.find((candidate) => candidate.value === value);
                  if (choice) setDraft({ ...draft, doneWithinDays: choice.days });
                }}
                aria-label="Completed within"
              >
                {DONE_WINDOWS.map((choice) => (
                  <ToggleButton key={choice.value} value={choice.value} sx={{ textTransform: 'none', px: 1.75 }}>
                    {choice.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </FilterGroup>
          </>
        );
      }}
    </FilterDialogFrame>
  );
}
