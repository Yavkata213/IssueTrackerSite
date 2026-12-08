import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fileObjectUrl, getDescriptionVersion, listDescriptionVersions, restoreDescriptionVersion } from '../../../api';
import { RichTextEditor } from '../../../components/editor';
import type { DescriptionVersion, DescriptionVersionDetail, DescriptionVersionSource } from '../../../types';
import { formatActivityTime } from '../../../utils/dates';

interface DescriptionHistoryDialogProps {
  workspaceId: string;
  sectionId: string;
  issueId: string;
  open: boolean;
  /** Whether this person may restore a version (`issue.edit`). */
  canRestore: boolean;
  onClose: () => void;
  onNotice: (message: string) => void;
}

const SOURCE_LABELS: Record<DescriptionVersionSource, string> = {
  IDLE: 'Saved after a pause',
  CLOSED: 'Saved when the text was closed',
  BEFORE_RESTORE: 'Before an older version was restored',
};

const failure = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** Ids of the pictures a document shows. */
function pictureIds(
  node: { type?: string; attrs?: Record<string, unknown>; content?: unknown[] },
  found: Set<string> = new Set(),
): Set<string> {
  if (node.type === 'image' && typeof node.attrs?.attachmentId === 'string') found.add(node.attrs.attachmentId);
  (node.content as (typeof node)[] | undefined)?.forEach((child) => pictureIds(child, found));
  return found;
}

/** The history of the description: the saved versions, a read-only look at one and "Restore". */
export function DescriptionHistoryDialog({
  workspaceId,
  sectionId,
  issueId,
  open,
  canRestore,
  onClose,
  onNotice,
}: DescriptionHistoryDialogProps) {
  const [versions, setVersions] = useState<DescriptionVersion[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<{ version: DescriptionVersionDetail; pictures: Map<string, string> } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const noticeRef = useRef(onNotice);

  useEffect(() => {
    noticeRef.current = onNotice;
  });

  const loadPage = useCallback(
    (before: string | null) => {
      setLoading(true);
      listDescriptionVersions(workspaceId, sectionId, issueId, before)
        .then((page) => {
          setVersions((current) => (before ? [...current, ...page.versions] : page.versions));
          setNextBefore(page.nextBefore);
        })
        .catch((error: unknown) => noticeRef.current(failure(error, 'The history could not be loaded.')))
        .finally(() => setLoading(false));
    },
    [workspaceId, sectionId, issueId],
  );

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    listDescriptionVersions(workspaceId, sectionId, issueId)
      .then((page) => {
        if (cancelled) return;
        setVersions(page.versions);
        setNextBefore(page.nextBefore);
      })
      .catch((error: unknown) => noticeRef.current(failure(error, 'The history could not be loaded.')))
      .finally(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, workspaceId, sectionId, issueId]);

  const select = (versionId: string) => {
    getDescriptionVersion(workspaceId, sectionId, issueId, versionId)
      .then(async (version) => {
        // The pictures are fetched first: the read-only text shows them by address.
        const pictures = new Map<string, string>();
        await Promise.all(
          [...pictureIds(version.content)].map(async (id) => {
            const path = `/api/workspaces/${workspaceId}/sections/${sectionId}/issues/${issueId}/attachments/${id}/content`;
            pictures.set(id, await fileObjectUrl(path).catch(() => ''));
          }),
        );
        for (const [id, url] of pictures) if (url === '') pictures.delete(id);
        setSelected({ version, pictures });
      })
      .catch((error: unknown) => onNotice(failure(error, 'This version could not be loaded.')));
  };

  const close = () => {
    setSelected(null);
    onClose();
  };

  const restore = () => {
    if (!selected) return;
    setRestoring(true);
    restoreDescriptionVersion(workspaceId, sectionId, issueId, selected.version.id)
      .then(close)
      .catch((error: unknown) => onNotice(failure(error, 'The version could not be restored.')))
      .finally(() => setRestoring(false));
  };

  return (
    <Dialog open={open} onClose={close} maxWidth="md" fullWidth>
      <DialogTitle>History</DialogTitle>
      <DialogContent dividers sx={{ display: 'flex', gap: 2, p: 0, height: 480 }}>
        <Box sx={{ width: 280, flexShrink: 0, overflowY: 'auto', borderRight: 1, borderColor: 'divider' }}>
          {versions.length === 0 && !loading && (
            <Typography color="text.secondary" sx={{ p: 2 }}>
              No versions yet. One is saved when people stop typing or close the text.
            </Typography>
          )}
          <List disablePadding>
            {versions.map((version) => (
              <ListItemButton key={version.id} selected={selected?.version.id === version.id} onClick={() => select(version.id)}>
                <ListItemText
                  primary={formatActivityTime(version.createdAt)}
                  secondary={`${version.createdBy?.displayName ?? 'A deleted user'} · ${SOURCE_LABELS[version.source]}`}
                />
              </ListItemButton>
            ))}
          </List>
          {loading && <CircularProgress size={20} sx={{ m: 2 }} />}
          {nextBefore && !loading && (
            <Button onClick={() => loadPage(nextBefore)} sx={{ m: 1 }}>
              Show older versions
            </Button>
          )}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0, overflowY: 'auto' }}>
          {selected ? (
            <RichTextEditor
              key={selected.version.id}
              initialDoc={selected.version.content}
              imageUrls={selected.pictures}
              editable={false}
              placeholder=""
              size="panel"
              onUploadImage={() => Promise.reject(new Error('Not available.'))}
              onAttachFiles={() => undefined}
              onDropFiles={() => undefined}
              onError={onNotice}
            />
          ) : (
            <Typography color="text.secondary" sx={{ p: 2 }}>
              Choose a version to see it.
            </Typography>
          )}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={close}>Close</Button>
        {canRestore && (
          <Button variant="contained" onClick={restore} disabled={!selected || restoring}>
            Restore this version
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
