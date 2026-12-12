import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

interface FilterGroupProps {
  title: string;
  /** Present for the groups that have several choices: selects every choice, or none when all are selected. */
  allSelected?: boolean;
  onToggleAll?: () => void;
  children: ReactNode;
}

/** One block of a filter dialog: a title (with "Select all" where there are several choices) above its choices. */
export function FilterGroup({ title, allSelected, onToggleAll, children }: FilterGroupProps) {
  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
        <Typography variant="overline" color="text.secondary">
          {title}
        </Typography>
        {onToggleAll && (
          <Button size="small" onClick={onToggleAll} sx={{ minWidth: 0, px: 1 }}>
            {allSelected ? 'Clear' : 'Select all'}
          </Button>
        )}
      </Box>
      {children}
    </Box>
  );
}
