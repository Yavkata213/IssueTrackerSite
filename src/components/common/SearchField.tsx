import SearchIcon from '@mui/icons-material/Search';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/** The search box of the issue toolbars. */
export function SearchField({ value, onChange }: SearchFieldProps) {
  return (
    <TextField
      size="small"
      placeholder="Search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      slotProps={{
        htmlInput: { 'aria-label': 'Search issues' },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon sx={{ color: 'action.active' }} />
            </InputAdornment>
          ),
        },
      }}
      sx={{ width: 196, '& .MuiOutlinedInput-root': { height: 40 } }}
    />
  );
}
