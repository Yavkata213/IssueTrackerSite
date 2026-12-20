import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { getErrorMessage } from '../../api';
import { LoadError, useLoad, useNotice } from '../../components/common';
import type { AuditPage, IsoTimestamp } from '../../types';
import { formatTimeAgo } from '../../utils/dates';
import type { AuditText } from './auditText';

/** What the list needs from an entry of either log. */
interface AuditRow {
  id: number;
  actorName: string | null;
  createdAt: IsoTimestamp;
}

interface AuditLogViewProps<T extends AuditRow> {
  /** Reads one page; `before` is the `nextBefore` of the page above (none for the newest). */
  load: (before?: number) => Promise<AuditPage<T>>;
  /** The list starts over when this changes (another workspace or section). */
  resetKey: string;
  describe: (entry: T) => AuditText;
}

/** The entries of an audit log, newest first, with "Load more" for older ones. */
export function AuditLogView<T extends AuditRow>({ load, resetKey, describe }: AuditLogViewProps<T>) {
  const first = useLoad(() => load(), [resetKey]);
  // Older pages loaded after the first one. They belong to that first page: when it is loaded again they are dropped.
  const [older, setOlder] = useState<{ after: AuditPage<T>; entries: T[]; nextBefore: number | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const { setNotice, toast } = useNotice();

  if (first.error) return <LoadError message={first.error} onRetry={first.reload} />;
  if (first.data === undefined) return null;

  const loaded = older !== null && older.after === first.data ? older : null;
  const entries = [...first.data.entries, ...(loaded?.entries ?? [])];
  const nextBefore = loaded ? loaded.nextBefore : first.data.nextBefore;

  const loadMore = () => {
    const firstPage = first.data;
    if (nextBefore === null || !firstPage) return;
    setBusy(true);
    load(nextBefore)
      .then((page) =>
        setOlder({
          after: firstPage,
          entries: [...(loaded?.entries ?? []), ...page.entries],
          nextBefore: page.nextBefore,
        }),
      )
      .catch((error: unknown) => setNotice(getErrorMessage(error)))
      .finally(() => setBusy(false));
  };

  return (
    <Box sx={{ pb: '34px' }}>
      {entries.length === 0 && <Typography color="text.secondary">Nothing has been recorded yet.</Typography>}
      {entries.length > 0 && (
        <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 2 }}>
          {entries.map((entry) => {
            const text = describe(entry);
            return (
              <Box
                key={entry.id}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 2,
                  px: 2,
                  py: 1.25,
                  borderBottom: 1,
                  borderColor: 'divider',
                  '&:last-of-type': { borderBottom: 0 },
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    <Box component="span" sx={{ fontWeight: 500 }}>
                      {entry.actorName ?? 'Someone who left'}
                    </Box>{' '}
                    {text.action}
                  </Typography>
                  {text.detail && (
                    <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                      {text.detail}
                    </Typography>
                  )}
                </Box>
                <Typography variant="caption" color="text.secondary" noWrap title={new Date(entry.createdAt).toLocaleString('en-GB')}>
                  {formatTimeAgo(entry.createdAt)}
                </Typography>
              </Box>
            );
          })}
        </Box>
      )}
      {nextBefore !== null && (
        <Button onClick={loadMore} disabled={busy} sx={{ mt: 1 }}>
          Load more
        </Button>
      )}
      {toast}
    </Box>
  );
}
