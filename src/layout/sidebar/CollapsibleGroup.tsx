import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { isGroupExpanded, rememberGroupExpanded } from './groupState';

interface CollapsibleGroupProps {
  /** Names the group in the browser's storage, where its open or closed state is remembered. */
  storageKey: string;
  title: string;
  /** Shown at the right edge of the header, e.g. the "add" button. */
  action?: ReactNode;
  /** Called with the new state whenever the person opens or closes the group. */
  onToggle?: (expanded: boolean) => void;
  children: ReactNode;
}

/** A sidebar group whose header opens and closes its content. The state is remembered per browser. */
export function CollapsibleGroup({ storageKey, title, action, onToggle, children }: CollapsibleGroupProps) {
  const [expanded, setExpanded] = useState(() => isGroupExpanded(storageKey));

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    onToggle?.(next);
    rememberGroupExpanded(storageKey, next);
  };

  return (
    <Box>
      <Box sx={{ height: 32, px: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <ButtonBase
          onClick={toggle}
          aria-expanded={expanded}
          sx={{ gap: 0.5, flex: 1, justifyContent: 'flex-start', height: 32, borderRadius: 1 }}
        >
          <ExpandMoreIcon
            sx={{ fontSize: 18, color: 'text.secondary', transform: expanded ? 'none' : 'rotate(-90deg)', transition: 'transform 120ms' }}
          />
          <Typography variant="overline" color="text.secondary">
            {title}
          </Typography>
        </ButtonBase>
        {action}
      </Box>
      {expanded && <Box sx={{ mt: '4px' }}>{children}</Box>}
    </Box>
  );
}

