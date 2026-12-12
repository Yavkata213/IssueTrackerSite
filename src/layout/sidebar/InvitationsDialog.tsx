import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { useId, useState } from 'react';
import { acceptMyInvitation, getErrorMessage } from '../../api';
import { useNotice, WorkspaceLogo } from '../../components/common';
import type { MyInvitation } from '../../types';

interface InvitationsDialogProps {
  open: boolean;
  invitations: MyInvitation[];
  onClose: () => void;
  /** Called with the id of the workspace the person joined. */
  onJoined: (workspaceId: string) => void;
}

/** The workspace invitations sent to the signed-in person's email, each with a Join button. */
export function InvitationsDialog({ open, invitations, onClose, onJoined }: InvitationsDialogProps) {
  const titleId = useId();
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const { setNotice, toast } = useNotice();

  const join = (invitation: MyInvitation) => {
    if (joiningId) return;
    setJoiningId(invitation.id);
    acceptMyInvitation(invitation.id)
      .then((result) => {
        setJoiningId(null);
        onJoined(result.workspaceId);
      })
      .catch((error: unknown) => {
        setNotice(getErrorMessage(error));
        setJoiningId(null);
      });
  };

  return (
    <Dialog open={open} onClose={joiningId ? undefined : onClose} aria-labelledby={titleId} maxWidth="xs" fullWidth>
      <DialogTitle id={titleId}>Workspace invitations</DialogTitle>
      <DialogContent>
        {invitations.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            You have no open invitations.
          </Typography>
        ) : (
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
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={joiningId !== null}>
          Close
        </Button>
      </DialogActions>
      {toast}
    </Dialog>
  );
}
