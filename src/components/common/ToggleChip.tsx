import Chip from '@mui/material/Chip';
import { alpha } from '@mui/material/styles';

interface ToggleChipProps {
  label: string;
  active: boolean;
  /** The colour of the chip while it is on: a quiet blue, or a loud red for things that need attention. */
  tone?: 'primary' | 'error';
  onClick: () => void;
}

/** A pill that switches a filter on and off. Off it is neutral; on it takes the colour of its tone. */
export function ToggleChip({ label, active, tone = 'primary', onClick }: ToggleChipProps) {
  const isError = tone === 'error';
  return (
    <Chip
      label={label}
      clickable
      aria-pressed={active}
      onClick={onClick}
      variant="outlined"
      sx={(theme) => ({
        height: 28,
        borderRadius: '14px',
        '& .MuiChip-label': { px: isError ? '20px' : 2 },
        color: isError ? 'text.secondary' : undefined,
        borderColor: 'surface.fieldBorder',
        bgcolor: 'background.paper',
        ...(active && {
          color: `${tone}.main`,
          borderColor: `${tone}.main`,
          bgcolor: alpha(theme.palette[tone].main, isError ? 0.16 : 0.08),
          fontWeight: isError ? 600 : undefined,
        }),
      })}
    />
  );
}
