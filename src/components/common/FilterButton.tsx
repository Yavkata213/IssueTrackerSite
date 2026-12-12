import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FilterListIcon from '@mui/icons-material/FilterList';
import Button from '@mui/material/Button';

interface FilterButtonProps {
  /** How many choices of the dialog are set; shown after the label. */
  count: number;
  onClick: () => void;
}

/** Opens the filter dialog. */
export function FilterButton({ count, onClick }: FilterButtonProps) {
  return (
    <Button
      variant="outlined"
      startIcon={<FilterListIcon />}
      endIcon={<ExpandMoreIcon />}
      onClick={onClick}
      sx={{ height: 40, px: 1.5, ml: 0.5, whiteSpace: 'nowrap', flexShrink: 0 }}
    >
      {count > 0 ? `Filter · ${count}` : 'Filter'}
    </Button>
  );
}
