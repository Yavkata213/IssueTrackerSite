import SettingsIcon from '@mui/icons-material/Settings';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { createIssue, createStatus, deleteStatus, getErrorMessage, getSectionBoard, moveIssue, reorderStatuses, updateStatus } from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { ConfirmDialog, ErrorToast, LoadError } from '../../components/common';
import { PageLayout } from '../../layout/PageLayout';
import type { IssueDetailData, SectionBoardData, Status } from '../../types';
import { isOverdue } from '../../utils/dates';
import { hasPermission, PERMISSION } from '../../utils/permissions';
import { isValidSectionKey } from '../../utils/sectionKey';
import { IssuePanel } from '../issue/IssuePanel';
import { useGatheredReload, useLiveSection } from '../live';
import { BoardView } from './board/BoardView';
import { StatusEditDialog } from './board/StatusEditDialog';
import { EMPTY_FILTERS, filterIssues, formatIssueId } from './filters';
import type { IssueFilterState } from './filters';
import { IssueToolbar } from './IssueToolbar';
import type { GroupBy, IssueView } from './IssueToolbar';
import { TableView } from './table/TableView';

const ISSUE_KEY = /^[A-Za-z]{2,5}-\d{1,9}$/;

function parseView(value: string | null): IssueView {
  return value === 'table' ? 'table' : 'board';
}

/** Route entry. Remounts the content when the section or workspace changes. */
export function SectionIssuesPage() {
  const { key = '' } = useParams();
  const { workspace } = useWorkspace();
  return <SectionIssuesContent key={`${workspace.id}:${key}`} sectionKey={key} />;
}

function SectionIssuesContent({ sectionKey }: { sectionKey: string }) {
  const { workspace, currentUser } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = parseView(searchParams.get('view'));

  // The key comes from the URL: check its shape before it is used for anything.
  const keyIsValid = isValidSectionKey(sectionKey);

  const [data, setData] = useState<SectionBoardData | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [filters, setFilters] = useState<IssueFilterState>(EMPTY_FILTERS);
  const [groupBy, setGroupBy] = useState<GroupBy>('status');

  useEffect(() => {
    let cancelled = false;
    if (keyIsValid) {
      getSectionBoard(workspace.id, sectionKey)
        .then((result) => {
          if (!cancelled) setData(result);
        })
        .catch((error: unknown) => {
          if (!cancelled) setLoadError(getErrorMessage(error));
        });
    }
    return () => {
      cancelled = true;
    };
  }, [workspace.id, sectionKey, keyIsValid, attempt]);

  const retry = () => {
    setLoadError(null);
    setAttempt((value) => value + 1);
  };

  const sectionId = data?.section.id;

  // Other people's changes (not your own: the board already shows those) load the board again.
  const reloadBoard = useGatheredReload(() => {
    getSectionBoard(workspace.id, sectionKey)
      .then((fresh) => {
        if (fresh) setData(fresh);
      })
      .catch(() => undefined);
  });
  useLiveSection(workspace.id, sectionId, (event) => {
    if (event.type === 'reconnected' || (event.type === 'change' && event.actorId !== currentUser.id)) reloadBoard();
  });

  // The issue panel: `?issue=IT-142`. Only an issue of this section is opened.
  const issueParam = searchParams.get('issue');
  const openIssueKey =
    issueParam !== null && ISSUE_KEY.test(issueParam) && issueParam.split('-')[0].toUpperCase() === sectionKey.toUpperCase()
      ? issueParam.toUpperCase()
      : null;
  // The panel keeps showing the last issue while it slides out.
  const [panelKey, setPanelKey] = useState(openIssueKey);
  if (openIssueKey !== null && openIssueKey !== panelKey) setPanelKey(openIssueKey);

  const openIssue = (issueId: string) => {
    const issue = data?.issues.find((i) => i.id === issueId);
    if (!data || !issue) return;
    const next = new URLSearchParams(searchParams);
    next.set('issue', formatIssueId(data.section.key, issue.number));
    setSearchParams(next);
  };
  const closeIssue = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('issue');
    setSearchParams(next, { replace: true });
  };

  /** The panel changed an issue: the board shows what the server now has. */
  const handleIssueChanged = useCallback((detail: IssueDetailData) => {
    setData((prev) => {
      if (!prev) return prev;
      const known = new Set(prev.members.map((u) => u.id));
      return {
        ...prev,
        issues: prev.issues.map((issue) =>
          issue.id === detail.issue.id
            ? { ...detail.issue, categoryIds: detail.categoryIds, assigneeIds: detail.assigneeIds }
            : issue,
        ),
        members: [...prev.members, ...detail.assignableUsers.filter((u) => !known.has(u.id))],
      };
    });
  }, []);

  /** A write failed: put the board back as it was and sync with the server. */
  const rollBack = useCallback(
    (snapshot: SectionBoardData | null | undefined, error: unknown) => {
      setNotice(getErrorMessage(error));
      if (snapshot) setData(snapshot);
      getSectionBoard(workspace.id, sectionKey)
        .then((fresh) => {
          if (fresh) setData(fresh);
        })
        .catch(() => undefined);
    },
    [workspace.id, sectionKey],
  );

  const handleMoveIssue = useCallback(
    (issueId: string, statusId: string, boardPosition: number) => {
      if (!sectionId) return;
      const snapshot = data;
      setData((prev) =>
        prev
          ? {
              ...prev,
              issues: prev.issues.map((issue) =>
                issue.id === issueId ? { ...issue, statusId, boardPosition } : issue,
              ),
            }
          : prev,
      );
      moveIssue(workspace.id, sectionId, issueId, { statusId, boardPosition }).catch((error: unknown) =>
        rollBack(snapshot, error),
      );
    },
    [workspace.id, sectionId, data, rollBack],
  );

  const handleReorderStatuses = useCallback(
    (orderedStatusIds: string[]) => {
      if (!sectionId) return;
      const snapshot = data;
      setData((prev) => {
        if (!prev) return prev;
        const statuses = orderedStatusIds.flatMap((id, position) => {
          const status = prev.statuses.find((s) => s.id === id);
          return status ? [{ ...status, position }] : [];
        });
        return { ...prev, statuses };
      });
      reorderStatuses(workspace.id, sectionId, orderedStatusIds).catch((error: unknown) =>
        rollBack(snapshot, error),
      );
    },
    [workspace.id, sectionId, data, rollBack],
  );

  const theme = useTheme();
  const [editingStatus, setEditingStatus] = useState<Status | null>(null);
  const [deletingStatus, setDeletingStatus] = useState<Status | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  /** Creates the issue in the column and shows it at the bottom; a failure is shown and rethrown so the card stays open. */
  const handleCreateIssue = useCallback(
    async (statusId: string, title: string) => {
      if (!sectionId) return;
      try {
        const created = await createIssue(workspace.id, sectionId, { statusId, title });
        setData((prev) => (prev ? { ...prev, issues: [...prev.issues, created] } : prev));
      } catch (error) {
        setNotice(getErrorMessage(error));
        throw error;
      }
    },
    [workspace.id, sectionId],
  );

  /** Adds a column with a free default name, then opens it for renaming. */
  const handleAddStatus = useCallback(() => {
    if (!sectionId || !data) return;
    const taken = new Set(data.statuses.map((s) => s.name.toLowerCase()));
    let name = 'New status';
    for (let n = 2; taken.has(name.toLowerCase()); n += 1) name = `New status ${n}`;
    const colors = theme.palette.categoryColors;
    const color = colors[data.statuses.length % colors.length];
    createStatus(workspace.id, sectionId, { name, color })
      .then((created) => {
        setData((prev) => (prev ? { ...prev, statuses: [...prev.statuses, created] } : prev));
        setEditingStatus(created);
      })
      .catch((error: unknown) => setNotice(getErrorMessage(error)));
  }, [workspace.id, sectionId, data, theme]);

  const handleSaveStatus = useCallback(
    async (status: Status, values: { name: string; color: string }) => {
      if (!sectionId) return;
      const saved = await updateStatus(workspace.id, sectionId, status.id, values);
      setData((prev) =>
        prev ? { ...prev, statuses: prev.statuses.map((s) => (s.id === saved.id ? saved : s)) } : prev,
      );
    },
    [workspace.id, sectionId],
  );

  const confirmDeleteStatus = () => {
    if (!sectionId || !deletingStatus) return;
    const status = deletingStatus;
    setDeleteBusy(true);
    deleteStatus(workspace.id, sectionId, status.id)
      .then(() => {
        setData((prev) =>
          prev ? { ...prev, statuses: prev.statuses.filter((s) => s.id !== status.id) } : prev,
        );
      })
      .catch((error: unknown) => setNotice(getErrorMessage(error)))
      .finally(() => {
        setDeleteBusy(false);
        setDeletingStatus(null);
      });
  };

  const maps = useMemo(
    () => ({
      categoriesById: new Map((data?.categories ?? []).map((c) => [c.id, c])),
      usersById: new Map((data?.members ?? []).map((u) => [u.id, u])),
    }),
    [data],
  );

  const visibleIssues = useMemo(
    () => (data ? filterIssues(data.issues, filters, data.section.key, currentUser.id) : []),
    [data, filters, currentUser.id],
  );
  const overdueCount = useMemo(() => (data ? data.issues.filter((i) => isOverdue(i)).length : 0), [data]);

  const setView = (next: IssueView) => {
    setSearchParams(next === 'board' ? {} : { view: next }, { replace: true });
  };

  if (!keyIsValid || data === null) {
    return (
      <PageLayout breadcrumbs={[{ label: workspace.name }, { label: 'Section not found' }]}>
        <Typography variant="h1" sx={{ pt: '34px' }}>
          Section not found
        </Typography>
        <Typography color="text.secondary">There is no section with the key “{sectionKey}” in this workspace.</Typography>
      </PageLayout>
    );
  }
  if (loadError) {
    return (
      <PageLayout breadcrumbs={[{ label: workspace.name }]}>
        <LoadError message={loadError} onRetry={retry} />
      </PageLayout>
    );
  }
  if (data === undefined) {
    return <PageLayout breadcrumbs={[{ label: workspace.name }]}>{null}</PageLayout>;
  }

  // Opened with an old key (after a key change): go to the current address, keeping `?view=`.
  if (data.section.key !== sectionKey.toUpperCase()) {
    const search = searchParams.toString();
    return <Navigate to={`${paths.section(data.section.key)}${search ? `?${search}` : ''}`} replace />;
  }

  const { section, permissions } = data;
  const viewLabel = view === 'board' ? 'Board' : 'Table';

  return (
    <PageLayout breadcrumbs={[{ label: workspace.name }, { label: section.name }, { label: viewLabel }]}>
      <Box sx={{ pt: '34px', flexShrink: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Typography variant="h1" component="h1">
            {section.name}
          </Typography>
          {hasPermission(permissions, PERMISSION.sectionSettingsEdit) && (
            <IconButton
              component={Link}
              to={paths.sectionSettings(section.key)}
              aria-label="Section settings"
              sx={{ width: 36, height: 36, bgcolor: 'background.paper', border: 1, borderColor: 'divider' }}
            >
              <SettingsIcon sx={{ fontSize: 20 }} />
            </IconButton>
          )}
        </Box>
        {section.description && (
          <Typography variant="body2" color="text.secondary">
            {section.description}
          </Typography>
        )}
        <Box sx={{ mt: '21px' }}>
          <IssueToolbar
            filters={filters}
            onFiltersChange={setFilters}
            overdueCount={overdueCount}
            view={view}
            onViewChange={setView}
            groupBy={groupBy}
            onGroupByChange={setGroupBy}
          />
        </Box>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', mt: view === 'board' ? 3 : '13px', pb: view === 'board' ? '34px' : 3 }}>
        {view === 'board' ? (
          <BoardView
            sectionKey={section.key}
            statuses={data.statuses}
            issues={visibleIssues}
            categoriesById={maps.categoriesById}
            usersById={maps.usersById}
            canMoveIssues={hasPermission(permissions, PERMISSION.issueMove)}
            canReorderStatuses={hasPermission(permissions, PERMISSION.statusesManage)}
            onMoveIssue={handleMoveIssue}
            onOpenIssue={openIssue}
            onReorderStatuses={handleReorderStatuses}
            canCreateIssues={hasPermission(permissions, PERMISSION.issueCreate)}
            canManageStatuses={hasPermission(permissions, PERMISSION.statusesManage)}
            onCreateIssue={handleCreateIssue}
            onAddStatus={handleAddStatus}
            onEditStatus={setEditingStatus}
            onDeleteStatus={setDeletingStatus}
          />
        ) : (
          <TableView
            sectionKey={section.key}
            statuses={data.statuses}
            issues={visibleIssues}
            categoriesById={maps.categoriesById}
            usersById={maps.usersById}
            onOpenIssue={openIssue}
          />
        )}
      </Box>
      {panelKey && (
        <IssuePanel open={openIssueKey !== null} issueKey={panelKey} onClose={closeIssue} onChanged={handleIssueChanged} />
      )}
      <StatusEditDialog status={editingStatus} onSave={handleSaveStatus} onClose={() => setEditingStatus(null)} />
      <ConfirmDialog
        open={deletingStatus !== null}
        title="Remove status"
        message={`Remove the status “${deletingStatus?.name ?? ''}”? A status that still has issues cannot be removed.`}
        confirmLabel="Remove"
        destructive
        busy={deleteBusy}
        onConfirm={confirmDeleteStatus}
        onClose={() => setDeletingStatus(null)}
      />
      <ErrorToast message={notice} onClose={() => setNotice(null)} />
    </PageLayout>
  );
}
