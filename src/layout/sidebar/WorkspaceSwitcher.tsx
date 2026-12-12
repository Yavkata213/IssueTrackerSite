import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Divider from '@mui/material/Divider';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import { startTransition, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listMyInvitations } from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { CountBadge, WorkspaceLogo } from '../../components/common';
import type { MyInvitation } from '../../types';
import { InvitationsDialog } from './InvitationsDialog';

/** Current workspace card at the top of the sidebar. Opens a menu to switch workspace. */
export function WorkspaceSwitcher() {
  const { workspace, workspaces, selectWorkspace, enterWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [invitations, setInvitations] = useState<MyInvitation[]>([]);
  const [invitationsOpen, setInvitationsOpen] = useState(false);

  // Asked again every time the menu opens, so the count is current without polling.
  useEffect(() => {
    if (!anchor && !invitationsOpen) return;
    let cancelled = false;
    listMyInvitations()
      .then((result) => {
        if (!cancelled) setInvitations(result);
      })
      .catch(() => {
        // The menu still works without the list.
      });
    return () => {
      cancelled = true;
    };
  }, [anchor, invitationsOpen]);

  return (
    <>
      <ButtonBase
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={anchor ? 'true' : undefined}
        sx={{
          width: '100%',
          height: 58,
          p: 1,
          gap: 1.5,
          justifyContent: 'flex-start',
          textAlign: 'left',
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
        }}
      >
        <WorkspaceLogo workspace={workspace} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h2" noWrap sx={{ lineHeight: '20px' }}>
            {workspace.name}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">
            {workspace.roleName} · {workspace.memberCount} members
          </Typography>
        </Box>
        <UnfoldMoreIcon sx={{ color: 'action.active' }} />
      </ButtonBase>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { width: 248, mt: 0.5 } } }}
      >
        {workspaces.map((item) => (
          <MenuItem
            key={item.id}
            selected={item.id === workspace.id}
            onClick={() => {
              setAnchor(null);
              if (item.id !== workspace.id) {
                // The router updates in a transition; switching in one too makes both commit together, so the
                // page of the old route never asks the new workspace for a section it does not have.
                navigate(paths.home);
                startTransition(() => selectWorkspace(item.id));
              }
            }}
            sx={{ gap: 1.5 }}
          >
            <WorkspaceLogo workspace={item} />
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                {item.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap component="div">
                {item.roleName} · {item.memberCount} members
              </Typography>
            </Box>
          </MenuItem>
        ))}
        <Divider />
        <MenuItem
          onClick={() => {
            setAnchor(null);
            setInvitationsOpen(true);
          }}
          sx={{ gap: 1.5 }}
        >
          <EmailOutlinedIcon fontSize="small" sx={{ color: 'action.active' }} />
          <Typography variant="body2" sx={{ flex: 1 }}>
            Invitations
          </Typography>
          {invitations.length > 0 && <CountBadge count={invitations.length} />}
        </MenuItem>
      </Menu>
      <InvitationsDialog
        open={invitationsOpen}
        invitations={invitations}
        onClose={() => setInvitationsOpen(false)}
        onJoined={(workspaceId) => {
          setInvitationsOpen(false);
          enterWorkspace(workspaceId, () => navigate(paths.home));
        }}
      />
    </>
  );
}
