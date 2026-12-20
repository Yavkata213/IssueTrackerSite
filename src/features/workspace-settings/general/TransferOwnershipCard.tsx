import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listWorkspaceMembers, transferWorkspaceOwnership } from '../../../api';
import { paths } from '../../../app/paths';
import { useWorkspace } from '../../../app/workspaceContext';
import { PasswordConfirmDialog } from '../../../components/common';
import { EditorCard, EditorHeader, RoleAvatar } from '../../../components/settings';
import type { User } from '../../../types';

const SUGGESTIONS = 20;
const TRANSFER_MESSAGE =
  'The person you choose becomes the only owner and can delete issues and hand the workspace on. ' +
  'You become a regular member. Only they can give it back.';

/** Hands the workspace to another member. Shown to the owner only. */
export function TransferOwnershipCard() {
  const { workspace, currentUser, reloadWorkspaces } = useWorkspace();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (workspace.ownerId !== currentUser.id) return null;

  const transfer = async (newOwner: User | null, password: string) => {
    if (!newOwner) return;
    await transferWorkspaceOwnership(workspace.id, newOwner.id, password);
    setOpen(false);
    reloadWorkspaces();
    navigate(paths.home);
  };

  return (
    <Box sx={{ pb: 3 }}>
      <EditorCard>
        <EditorHeader
          leading={<RoleAvatar size={44} selected />}
          title="Transfer ownership"
          subtitle="Give this workspace to another member. You stay as a member."
          actions={
            <Button variant="outlined" color="error" onClick={() => setOpen(true)}>
              Transfer ownership
            </Button>
          }
        />
      </EditorCard>
      {open && <TransferDialog workspaceId={workspace.id} selfId={currentUser.id} onTransfer={transfer} onClose={() => setOpen(false)} />}
    </Box>
  );
}

interface TransferDialogProps {
  workspaceId: string;
  selfId: string;
  onTransfer: (newOwner: User | null, password: string) => Promise<void>;
  onClose: () => void;
}

function TransferDialog({ workspaceId, selfId, onTransfer, onClose }: TransferDialogProps) {
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState<User[]>([]);
  const [chosen, setChosen] = useState<User | null>(null);

  useEffect(() => {
    let cancelled = false;
    listWorkspaceMembers(workspaceId, {
      search,
      roleId: null,
      sectionId: null,
      status: 'ACTIVE',
      sort: 'name',
      page: 0,
      pageSize: SUGGESTIONS,
    })
      .then((page) => {
        if (!cancelled) setOptions(page.items.map((member) => member.user).filter((user) => user.id !== selfId));
      })
      .catch(() => {
        if (!cancelled) setOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId, selfId, search]);

  return (
    <PasswordConfirmDialog
      title="Transfer ownership"
      message={TRANSFER_MESSAGE}
      confirmLabel="Transfer"
      extraReady={chosen !== null}
      onConfirm={(password) => onTransfer(chosen, password)}
      onClose={onClose}
    >
      <Autocomplete
        options={options}
        value={chosen}
        onChange={(_, value) => setChosen(value)}
        onInputChange={(_, value) => setSearch(value)}
        filterOptions={(all) => all}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        getOptionLabel={(user) => user.displayName}
        renderOption={(props, user) => (
          <li {...props} key={user.id}>
            <Box>
              <Typography variant="body2">{user.displayName}</Typography>
              <Typography variant="caption" color="text.secondary">
                {user.email}
              </Typography>
            </Box>
          </li>
        )}
        renderInput={(params) => <TextField {...params} label="New owner" placeholder="Search members" />}
      />
    </PasswordConfirmDialog>
  );
}
