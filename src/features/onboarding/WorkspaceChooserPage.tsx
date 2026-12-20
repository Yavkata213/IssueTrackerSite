import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { acceptMyInvitation, getErrorMessage, listDeletedWorkspaces, listMyInvitations, restoreWorkspace } from '../../api';
import { useAuth } from '../../app/authContext';
import { AuthLayout, useNotice, WorkspaceLogo } from '../../components/common';
import type { DeletedWorkspace, MyInvitation, WorkspaceSummary } from '../../types';
import { formatLongDate } from '../../utils/dates';
import { CreateWorkspaceDialog } from './CreateWorkspaceDialog';

interface WorkspaceChooserPageProps {
  /** The workspaces the person belongs to; empty for someone who has none yet. */
  workspaces: WorkspaceSummary[];
  /** Called with the id of a workspace the person picked. */
  onSelect: (workspaceId: string) => void;
  /** Called with the id of the workspace the person joined or created; settles when the workspace is open or failed. */
  onEntered: (workspaceId: string) => Promise<void>;
}

/** The main screen of a signed-in person: open one of their workspaces, join one they were invited to, or create one. */
export function WorkspaceChooserPage({ workspaces, onSelect, onEntered }: WorkspaceChooserPageProps) {
  const { user, signOut } = useAuth();
  const [invitations, setInvitations] = useState<MyInvitation[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<DeletedWorkspace[]>([]);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const { setNotice, toast } = useNotice();
  const hasWorkspaces = workspaces.length > 0;
  const hasInvitations = invitations !== null && invitations.length > 0;

  useEffect(() => {
    let cancelled = false;
    listMyInvitations()
      .then((result) => {
        if (!cancelled) setInvitations(result);
      })
      .catch(() => {
        if (!cancelled) setInvitations([]);
      });
    listDeletedWorkspaces()
      .then((result) => {
        if (!cancelled) setDeleted(result);
      })
      .catch(() => {
        // The chooser works without the list of deleted workspaces.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const restore = (workspace: DeletedWorkspace) => {
    if (restoringId) return;
    setRestoringId(workspace.id);
    restoreWorkspace(workspace.id)
      .then(() => {
        // Restored for good, whatever happens when it is opened next.
        setDeleted((list) => list.filter((item) => item.id !== workspace.id));
        return onEntered(workspace.id);
      })
      .catch((error: unknown) => setNotice(getErrorMessage(error)))
      .finally(() => setRestoringId(null));
  };

  const join = (invitation: MyInvitation) => {
    if (joiningId) return;
    setJoiningId(invitation.id);
    acceptMyInvitation(invitation.id)
      .then((result) => onEntered(result.workspaceId))
      .catch((error: unknown) => setNotice(getErrorMessage(error)))
      .finally(() => setJoiningId(null));
  };

  const firstName = user ? user.displayName.split(' ')[0] : '';
  const title = hasWorkspaces ? 'Your workspaces' : `Welcome${firstName ? `, ${firstName}` : ''}`;
  const subtitle = hasWorkspaces
    ? 'Open a workspace, join one you were invited to, or start your own.'
    : 'You are not in a workspace yet. Join one you were invited to, or start your own.';

  return (
    <AuthLayout
      title={title}
      subtitle={subtitle}
      footer={
        <Button onClick={() => void signOut()} sx={{ fontWeight: 400 }}>
          Sign out
        </Button>
      }
    >
      {hasWorkspaces && (
        <Box sx={{ mb: 3 }}>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {workspaces.map((workspace) => (
              <Box component="li" key={workspace.id}>
                <ButtonBase
                  onClick={() => onSelect(workspace.id)}
                  sx={{
                    width: '100%',
                    p: 1.5,
                    gap: 2,
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1,
                  }}
                >
                  <WorkspaceLogo workspace={workspace} size={40} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                      {workspace.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap component="div">
                      {workspace.roleName} · {workspace.memberCount} members
                    </Typography>
                  </Box>
                </ButtonBase>
              </Box>
            ))}
          </Box>
          <Divider sx={{ mt: 3 }} />
        </Box>
      )}
      {hasInvitations && (
        <Box sx={{ mb: 3 }}>
          <Typography variant="body2" sx={{ fontWeight: 500, mb: 1.5 }}>
            Invitations for you
          </Typography>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {invitations.map((invitation) => (
              <Box
                component="li"
                key={invitation.id}
                sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}
              >
                <WorkspaceLogo workspace={{ name: invitation.workspaceName, logoUrl: invitation.workspaceLogoUrl }} size={40} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                    {invitation.workspaceName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap component="div">
                    {invitation.roleName}
                    {invitation.invitedByName ? ` · invited by ${invitation.invitedByName}` : ''}
                  </Typography>
                </Box>
                <Button variant="contained" size="small" disabled={joiningId !== null} onClick={() => join(invitation)}>
                  {joiningId === invitation.id ? 'Joining…' : 'Join'}
                </Button>
              </Box>
            ))}
          </Box>
          <Divider sx={{ mt: 3 }} />
        </Box>
      )}
      <Button
        variant={hasWorkspaces || hasInvitations ? 'outlined' : 'contained'}
        size="large"
        fullWidth
        onClick={() => setCreating(true)}
        sx={{ height: 44, fontWeight: 500 }}
      >
        Create a workspace
      </Button>
      {deleted.length > 0 && (
        <Box sx={{ mt: 3 }}>
          <Typography variant="body2" sx={{ fontWeight: 500, mb: 1.5 }}>
            Deleted workspaces
          </Typography>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {deleted.map((workspace) => (
              <Box
                component="li"
                key={workspace.id}
                sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                    {workspace.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap component="div">
                    Deleted for good on {formatLongDate(workspace.purgeAt)}
                  </Typography>
                </Box>
                <Button variant="outlined" size="small" disabled={restoringId !== null} onClick={() => restore(workspace)}>
                  {restoringId === workspace.id ? 'Restoring…' : 'Restore'}
                </Button>
              </Box>
            ))}
          </Box>
        </Box>
      )}
      <CreateWorkspaceDialog open={creating} onClose={() => setCreating(false)} onCreated={onEntered} />
      {toast}
    </AuthLayout>
  );
}
