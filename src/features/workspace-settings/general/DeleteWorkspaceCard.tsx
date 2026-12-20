import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { startTransition, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteWorkspace } from '../../../api';
import { paths } from '../../../app/paths';
import { useWorkspace } from '../../../app/workspaceContext';
import { PasswordConfirmDialog } from '../../../components/common';
import { EditorCard, EditorHeader, RoleAvatar } from '../../../components/settings';

const DELETE_MESSAGE =
  'Nobody can open the workspace while it is deleted, and open invitations are withdrawn. Its sections, issues and ' +
  'members are kept, and you can restore it from the workspace list for 30 days.';

/** Deletes the workspace for 30 days (it can be restored). Shown to the owner only. */
export function DeleteWorkspaceCard() {
  const { workspace, currentUser, reloadWorkspaces, leaveWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [typedName, setTypedName] = useState('');

  if (workspace.ownerId !== currentUser.id) return null;

  const close = () => {
    setOpen(false);
    setTypedName('');
  };

  const remove = async (password: string) => {
    await deleteWorkspace(workspace.id, password);
    close();
    reloadWorkspaces();
    // The router and the selection change together, so the page of this workspace is not asked for anything more.
    navigate(paths.home);
    startTransition(leaveWorkspace);
  };

  return (
    <Box sx={{ pb: 12 }}>
      <EditorCard>
        <EditorHeader
          leading={<RoleAvatar size={44} selected />}
          title="Delete workspace"
          subtitle="Hides the workspace from everyone. You can restore it for 30 days, then it is deleted for good."
          actions={
            <Button variant="outlined" color="error" onClick={() => setOpen(true)}>
              Delete workspace
            </Button>
          }
        />
      </EditorCard>
      {open && (
        <PasswordConfirmDialog
          title="Delete workspace"
          message={DELETE_MESSAGE}
          confirmLabel="Delete"
          extraReady={typedName === workspace.name}
          onConfirm={remove}
          onClose={close}
        >
          <TextField
            label={`Type "${workspace.name}" to confirm`}
            value={typedName}
            onChange={(event) => setTypedName(event.target.value)}
            autoComplete="off"
          />
        </PasswordConfirmDialog>
      )}
    </Box>
  );
}
