import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { startTransition, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteSection, getErrorMessage } from '../../../api';
import { paths } from '../../../app/paths';
import { useWorkspace } from '../../../app/workspaceContext';
import { ConfirmDialog } from '../../../components/common';
import type { Section } from '../../../types';

interface DeleteSectionCardProps {
  workspaceId: string;
  section: Section;
  onNotice: (message: string) => void;
}

/** Deletes the section for 30 days (the workspace owner can restore it). Shown to the owner only. */
export function DeleteSectionCard({ workspaceId, section, onNotice }: DeleteSectionCardProps) {
  const { workspace, currentUser, reloadSections } = useWorkspace();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (workspace.ownerId !== currentUser.id) return null;

  const remove = () => {
    if (deleting) return;
    setDeleting(true);
    deleteSection(workspaceId, section.id)
      // The sidebar list is loaded again first: the home page opens the first section of it, which must not be
      // the one that was just deleted.
      .then(() => reloadSections())
      .then(() => {
        setConfirming(false);
        startTransition(() => navigate(paths.home));
      })
      .catch((error: unknown) => onNotice(getErrorMessage(error)))
      .finally(() => setDeleting(false));
  };

  return (
    <Box
      sx={{
        // Spans both columns of the grid it sits in (the grid gives the gap and the space below).
        gridColumn: '1 / -1',
        px: 3,
        py: 2,
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="h2" sx={{ fontSize: 20, lineHeight: '24px' }}>
          Delete section
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Hides the section and its issues from everyone. You can restore it for 30 days; its key stays reserved.
        </Typography>
      </Box>
      <Button variant="outlined" color="error" onClick={() => setConfirming(true)}>
        Delete section
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Delete section"
        message={`Delete ${section.name}? Nobody can open it or its issues until you restore it, which you can do for 30 days.`}
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onConfirm={remove}
        onClose={() => setConfirming(false)}
      />
    </Box>
  );
}
