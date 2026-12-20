import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { startTransition } from 'react';
import { useNavigate } from 'react-router-dom';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { WorkspaceLogo } from '../../components/common';

/** Current workspace card at the top of the sidebar, with the button back to the main screen of workspaces. */
export function WorkspaceSwitcher() {
  const { workspace, leaveWorkspace } = useWorkspace();
  const navigate = useNavigate();

  const changeWorkspace = () => {
    // The router updates in a transition; leaving in one too makes both commit together, so the page of the old
    // route never asks the next workspace for a section it does not have.
    navigate(paths.home);
    startTransition(leaveWorkspace);
  };

  return (
    <>
      <Box
        sx={{
          height: 58,
          p: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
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
      </Box>
      <Button
        fullWidth
        size="small"
        startIcon={<SwapHorizIcon />}
        onClick={changeWorkspace}
        sx={{ mt: 1, justifyContent: 'flex-start', fontWeight: 400 }}
      >
        Change workspace
      </Button>
    </>
  );
}
