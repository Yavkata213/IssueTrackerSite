import SettingsIcon from '@mui/icons-material/Settings';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage, getInbox, markNotificationsRead } from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { useNotice, LoadError, UserAvatar } from '../../components/common';
import { PageLayout } from '../../layout/PageLayout';
import type { AppNotification, InboxTab } from '../../types';
import { formatTimeAgo } from '../../utils/dates';
import { formatIssueId } from '../section-issues/filters';
import { groupByDay } from './groupByDay';
import { describe } from './notificationText';

const TABS: { value: InboxTab; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'COMMENTS', label: 'Comments' },
];

/** Route entry. Starts over when the workspace changes. */
export function InboxPage() {
  const { workspace } = useWorkspace();
  return <InboxContent key={workspace.id} />;
}

/**
 * What is new stays bold while the person is on the page. A notification counts as read when the mouse rests on it,
 * and the rest when the person leaves the page, so the next visit shows them grayed.
 */
function InboxContent() {
  const { workspace, reloadUnreadCount } = useWorkspace();
  const navigate = useNavigate();
  const [tab, setTab] = useState<InboxTab>('ALL');
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { setNotice, toast } = useNotice();
  const [attempt, setAttempt] = useState(0);
  // Notifications that were new when they were loaded and have not been read yet.
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const newIdsRef = useRef(newIds);
  useEffect(() => {
    newIdsRef.current = newIds;
  }, [newIds]);

  const markRead = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      markNotificationsRead(workspace.id, ids)
        .then(reloadUnreadCount)
        .catch(() => undefined);
    },
    [workspace.id, reloadUnreadCount],
  );

  // Leaving the page (or hiding the window) reads everything that was shown.
  useEffect(() => {
    const flush = () => {
      markRead([...newIdsRef.current]);
      newIdsRef.current = new Set();
    };
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      flush();
    };
  }, [markRead]);

  useEffect(() => {
    let cancelled = false;
    getInbox(workspace.id, tab)
      .then((page) => {
        if (cancelled) return;
        setItems(page.notifications);
        setNextBefore(page.nextBefore);
        setNewIds((prev) => new Set([...prev, ...page.notifications.filter((n) => n.readAt === null).map((n) => n.id)]));
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(getErrorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [workspace.id, tab, attempt]);

  const changeTab = (next: InboxTab) => {
    setItems(null);
    setNextBefore(null);
    setTab(next);
  };

  const loadMore = () => {
    if (!nextBefore) return;
    getInbox(workspace.id, tab, nextBefore)
      .then((page) => {
        setItems((prev) => [...(prev ?? []), ...page.notifications]);
        setNextBefore(page.nextBefore);
        setNewIds((prev) => new Set([...prev, ...page.notifications.filter((n) => n.readAt === null).map((n) => n.id)]));
      })
      .catch((error: unknown) => setNotice(getErrorMessage(error)));
  };

  const read = (id: string) => {
    if (!newIdsRef.current.has(id)) return;
    setNewIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    markRead([id]);
  };

  const breadcrumbs = [{ label: workspace.name }, { label: 'Inbox' }];

  if (loadError) {
    return (
      <PageLayout breadcrumbs={breadcrumbs}>
        <LoadError
          message={loadError}
          onRetry={() => {
            setLoadError(null);
            setAttempt((value) => value + 1);
          }}
        />
      </PageLayout>
    );
  }

  const groups = groupByDay(items ?? []);

  return (
    <PageLayout breadcrumbs={breadcrumbs}>
      <Box sx={{ pt: '34px', flexShrink: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Typography variant="h1" component="h1">
            Inbox
          </Typography>
          <IconButton
            component={Link}
            to={paths.inboxSettings}
            aria-label="Inbox settings"
            sx={{ width: 36, height: 36, bgcolor: 'background.paper', border: 1, borderColor: 'divider' }}
          >
            <SettingsIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Box>
        <Tabs value={tab} onChange={(_, value: InboxTab) => changeTab(value)} sx={{ mt: 1 }}>
          {TABS.map((entry) => (
            <Tab key={entry.value} value={entry.value} label={entry.label} />
          ))}
        </Tabs>
      </Box>

      <Box sx={{ mt: 2, pb: '34px', flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {items !== null && items.length === 0 && (
          <Typography color="text.secondary">Nothing here yet.</Typography>
        )}
        {groups.map((group) => (
          <Box key={group.title} sx={{ mb: 2 }}>
            <Typography variant="overline" color="text.secondary">
              {group.title}
            </Typography>
            <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 2, mt: 0.5 }}>
              {group.items.map((item) => {
                const isNew = newIds.has(item.id);
                const key = formatIssueId(item.issue.sectionKey, item.issue.number);
                return (
                  <Box
                    key={item.id}
                    role="link"
                    tabIndex={0}
                    onMouseEnter={() => read(item.id)}
                    onFocus={() => read(item.id)}
                    onClick={() => navigate(paths.sectionIssue(item.issue.sectionKey, key))}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') navigate(paths.sectionIssue(item.issue.sectionKey, key));
                    }}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 2,
                      px: 2,
                      minHeight: 64,
                      cursor: 'pointer',
                      borderBottom: 1,
                      borderColor: 'divider',
                      '&:last-of-type': { borderBottom: 0 },
                      '&:hover': { bgcolor: 'action.hover' },
                      color: isNew ? 'text.primary' : 'text.secondary',
                    }}
                  >
                    {item.actor ? (
                      <UserAvatar user={item.actor} size={36} />
                    ) : (
                      <Box sx={{ width: 36, height: 36, borderRadius: '50%', bgcolor: 'action.hover' }} />
                    )}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: isNew ? 700 : 400, overflowWrap: 'anywhere' }}>
                        {describe(item)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {key} · {item.issue.title}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {item.issue.sectionName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ minWidth: 72, textAlign: 'right' }}>
                      {formatTimeAgo(item.createdAt)}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </Box>
        ))}
        {nextBefore && (
          <Button onClick={loadMore} sx={{ mt: 1 }}>
            Load more
          </Button>
        )}
      </Box>
      {toast}
    </PageLayout>
  );
}
