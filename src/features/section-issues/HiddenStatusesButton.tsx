import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { useId, useState } from 'react';
import { StatusDot } from '../../components/common';
import type { Status } from '../../types';

interface HiddenStatusesButtonProps {
  hidden: Status[];
  onShow: (statusId: string) => void;
  onShowAll: () => void;
}

/** "Hidden statuses · 2": opens the list of the columns this person hid, to show them again. */
export function HiddenStatusesButton({ hidden, onShow, onShowAll }: HiddenStatusesButtonProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();

  return (
    <>
      <Button
        variant="outlined"
        startIcon={<VisibilityOffIcon />}
        aria-haspopup="menu"
        aria-controls={anchor ? menuId : undefined}
        aria-expanded={anchor ? 'true' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ height: 40, px: 1.5, whiteSpace: 'nowrap', flexShrink: 0 }}
      >
        Hidden statuses · {hidden.length}
      </Button>
      <Menu id={menuId} anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {hidden.map((status) => (
          <MenuItem
            key={status.id}
            onClick={() => {
              onShow(status.id);
              setAnchor(null);
            }}
            sx={{ gap: 1.25 }}
          >
            <StatusDot color={status.color} />
            Show {status.name}
          </MenuItem>
        ))}
        {hidden.length > 1 && <Divider />}
        {hidden.length > 1 && (
          <MenuItem
            onClick={() => {
              onShowAll();
              setAnchor(null);
            }}
          >
            Show all
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
