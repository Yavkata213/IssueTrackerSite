import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import type { Priority } from '../../types';
import { toggled } from '../../utils/lists';
import { PRIORITY_ORDER, PRIORITY_TITLES } from '../../utils/priorities';
import { FilterGroup } from './FilterGroup';

interface PriorityFilterGroupProps {
  selected: Priority[];
  onChange: (priorities: Priority[]) => void;
}

/** The priority choices of a filter dialog. Nothing chosen means every priority. */
export function PriorityFilterGroup({ selected, onChange }: PriorityFilterGroupProps) {
  const allSelected = PRIORITY_ORDER.every((priority) => selected.includes(priority));

  return (
    <FilterGroup title="Priority" allSelected={allSelected} onToggleAll={() => onChange(allSelected ? [] : [...PRIORITY_ORDER])}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1 }}>
        {PRIORITY_ORDER.map((priority) => (
          <FormControlLabel
            key={priority}
            control={
              <Checkbox size="small" checked={selected.includes(priority)} onChange={() => onChange(toggled(selected, priority))} />
            }
            label={PRIORITY_TITLES[priority]}
          />
        ))}
      </Box>
    </FilterGroup>
  );
}
