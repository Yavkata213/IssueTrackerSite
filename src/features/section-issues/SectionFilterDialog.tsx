import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import { FilterDialogFrame, FilterGroup, PeopleFilterGroup, PriorityFilterGroup } from '../../components/filters';
import type { Category, User } from '../../types';
import { toggled } from '../../utils/lists';
import type { IssueFilterState } from './filters';

interface SectionFilterDialogProps {
  open: boolean;
  filters: IssueFilterState;
  /** The people of the section: the choices of the assignee filter. */
  people: User[];
  categories: Category[];
  onApply: (filters: IssueFilterState) => void;
  onClose: () => void;
}

/**
 * The filter of a section board or table: assignees, priorities, categories and whether finished issues are
 * shown. Nothing chosen means "all". The changes apply when the person presses Apply.
 */
export function SectionFilterDialog({ open, filters, people, categories, onApply, onClose }: SectionFilterDialogProps) {
  return (
    <FilterDialogFrame
      open={open}
      value={filters}
      cleared={(draft) => ({ ...draft, assigneeIds: [], priorities: [], categoryIds: [], hideDone: false })}
      onApply={onApply}
      onClose={onClose}
    >
      {(draft, setDraft) => {
        const allCategoriesSelected =
          categories.length > 0 && categories.every((category) => draft.categoryIds.includes(category.id));
        return (
          <>
            <PeopleFilterGroup
              title="Assignees"
              people={people}
              selectedIds={draft.assigneeIds}
              onChange={(assigneeIds) => setDraft({ ...draft, assigneeIds })}
            />

            <Divider sx={{ my: 1.5 }} />

            <PriorityFilterGroup selected={draft.priorities} onChange={(priorities) => setDraft({ ...draft, priorities })} />

            {categories.length > 0 && (
              <>
                <Divider sx={{ my: 1.5 }} />
                <FilterGroup
                  title="Categories"
                  allSelected={allCategoriesSelected}
                  onToggleAll={() =>
                    setDraft({ ...draft, categoryIds: allCategoriesSelected ? [] : categories.map((category) => category.id) })
                  }
                >
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1 }}>
                    {categories.map((category) => (
                      <FormControlLabel
                        key={category.id}
                        control={
                          <Checkbox
                            size="small"
                            checked={draft.categoryIds.includes(category.id)}
                            onChange={() => setDraft({ ...draft, categoryIds: toggled(draft.categoryIds, category.id) })}
                          />
                        }
                        label={category.isArchived ? `${category.name} (archived)` : category.name}
                      />
                    ))}
                  </Box>
                </FilterGroup>
              </>
            )}

            <Divider sx={{ my: 1.5 }} />

            <FilterGroup title="Finished issues">
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={draft.hideDone}
                    onChange={(event) => setDraft({ ...draft, hideDone: event.target.checked })}
                  />
                }
                label="Hide done issues"
              />
            </FilterGroup>
          </>
        );
      }}
    </FilterDialogFrame>
  );
}
