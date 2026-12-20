import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage, listDeletedSections, restoreSection } from '../../../api';
import { useWorkspace } from '../../../app/workspaceContext';
import { useNotice } from '../../../components/common';
import { EditorCard, EditorHeader, RoleAvatar } from '../../../components/settings';
import type { DeletedSection } from '../../../types';
import { formatLongDate } from '../../../utils/dates';

/** The deleted sections the owner can still restore. Shown to the owner only, and only when there are any. */
export function DeletedSectionsCard() {
  const { workspace, currentUser, reloadSections } = useWorkspace();
  const [deleted, setDeleted] = useState<DeletedSection[]>([]);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const { setNotice, toast } = useNotice();
  const isOwner = workspace.ownerId === currentUser.id;

  const load = useCallback(() => {
    listDeletedSections(workspace.id)
      .then(setDeleted)
      .catch((error: unknown) => setNotice(getErrorMessage(error)));
  }, [workspace.id, setNotice]);

  useEffect(() => {
    if (isOwner) load();
  }, [isOwner, load]);

  if (!isOwner || deleted.length === 0) return null;

  const restore = (section: DeletedSection) => {
    if (restoringId) return;
    setRestoringId(section.id);
    restoreSection(workspace.id, section.id)
      .then(() => {
        reloadSections();
        load();
      })
      .catch((error: unknown) => setNotice(getErrorMessage(error)))
      .finally(() => setRestoringId(null));
  };

  return (
    <Box sx={{ pb: 3 }}>
      <EditorCard>
        <EditorHeader
          leading={<RoleAvatar size={44} selected />}
          title="Deleted sections"
          subtitle="Restore a section within 30 days of deleting it. Its key stays reserved meanwhile."
        />
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {deleted.map((section) => (
            <Box
              component="li"
              key={section.id}
              sx={{ px: 3, py: 1.5, display: 'flex', alignItems: 'center', gap: 2, borderBottom: 1, borderColor: 'divider' }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                  {section.name} · {section.key}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap component="div">
                  Deleted for good on {formatLongDate(section.purgeAt)}
                </Typography>
              </Box>
              <Button variant="outlined" disabled={restoringId !== null} onClick={() => restore(section)}>
                Restore
              </Button>
            </Box>
          ))}
        </Box>
      </EditorCard>
      {toast}
    </Box>
  );
}
