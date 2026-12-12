import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import TextField from '@mui/material/TextField';
import type { User } from '../../types';
import { UserAvatar } from '../common';
import { FilterGroup } from './FilterGroup';

interface PeopleFilterGroupProps {
  title: string;
  /** The people that can be chosen. */
  people: User[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

/** A select menu for several people at once (assignees), with "Select all". Nothing chosen means everyone. */
export function PeopleFilterGroup({ title, people, selectedIds, onChange }: PeopleFilterGroupProps) {
  // Chosen people who are no longer in the list (nobody is assigned to them now) stay chosen and visible.
  const known = new Map(people.map((person) => [person.id, person]));
  const selected = selectedIds.flatMap((id) => known.get(id) ?? []);
  const allSelected = people.length > 0 && people.every((person) => selectedIds.includes(person.id));

  return (
    <FilterGroup
      title={title}
      allSelected={allSelected}
      onToggleAll={people.length > 0 ? () => onChange(allSelected ? [] : people.map((person) => person.id)) : undefined}
    >
      <Autocomplete
        multiple
        size="small"
        disableCloseOnSelect
        limitTags={2}
        options={people}
        value={selected}
        getOptionLabel={(person) => person.displayName}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        onChange={(_event, value) => onChange(value.map((person) => person.id))}
        noOptionsText="Nobody is assigned to an issue yet"
        renderOption={(props, person, { selected: isSelected }) => {
          const { key, ...rest } = props;
          return (
            <li key={key} {...rest}>
              <Checkbox size="small" checked={isSelected} sx={{ mr: 1, p: 0 }} />
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <UserAvatar user={person} size={20} />
                {person.displayName}
              </Box>
            </li>
          );
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder={selected.length === 0 ? 'Anyone' : undefined}
            slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, 'aria-label': title } }}
          />
        )}
      />
    </FilterGroup>
  );
}
