import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import IconButton from '@mui/material/IconButton';
import { Link } from 'react-router-dom';

interface BackButtonProps {
  to: string;
  label: string;
}

/** Round button after a page title that leads back to the page the settings belong to. */
export function BackButton({ to, label }: BackButtonProps) {
  return (
    <IconButton
      component={Link}
      to={to}
      aria-label={label}
      sx={{ width: 36, height: 36, bgcolor: 'background.paper', border: 1, borderColor: 'divider' }}
    >
      <ArrowBackIcon sx={{ fontSize: 20 }} />
    </IconButton>
  );
}
