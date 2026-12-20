import SettingsIcon from '@mui/icons-material/Settings';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import {
  createIssue,
  createStatus,
  deleteIssue,
  deleteStatus,
  getErrorMessage,
  getSectionBoard,
  moveIssue,
  reorderStatuses,
  updateStatus,
} from '../../api';
import { paths } from '../../app/paths';
import { useWorkspace } from '../../app/workspaceContext';
import { ConfirmDialog, useNotice, LoadError } from '../../components/common';
import { PageLayout } from '../../layout/PageLayout';
import type { IssueDetailData, IssueListItem, SectionBoardData, Status } from '../../types';
import { isOverdue } from '../../utils/dates';
import { hasPermission, PERMISSION } from '../../utils/permissions';
import { isValidSectionKey } from '../../utils/sectionKey';
import { DELETE_ISSUE_WARNING } from '../issue/deleteIssueWarning';
import { IssuePanel } from '../issue/IssuePanel';
import { useIssuePanel } from '../issue/useIssuePanel';
import { changesAccess, useGatheredReload, useLiveSection, useWorkspaceEvents } from '../live';
import { BoardView } from './board/BoardView';
import { GroupedBoard } from './board/GroupedBoard';
import { StatusEditDialog } from './board/StatusEditDialog';
import { countDialogFilters, EMPTY_FILTERS, filterIssues, formatIssueId } from './filters';
import type { IssueFilterState } from './filters';
import { IssueToolbar } from './IssueToolbar';
import type { GroupBy, IssueView } from './IssueToolbar';
import { SectionFilterDialog } from './SectionFilterDialog';
import { TableView } from './table/TableView';
import { useHiddenStatuses } from './useHiddenStatuses';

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
  const { setNotice, toast } = useNotice();
  const [filters, setFilters] = useState<IssueFilterState>(EMPTY_FILTERS);
  const [groupBy, setGroupBy] = useState<GroupBy>('status');
  const [filterOpen, setFilterOpen] = useState(false);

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

  // Other people's changes (not your own: the board already shows those) load the board again, and so does a change
  // of roles or membership, which may have taken the section away (then the board is gone: not found).
  const reloadBoard = useGatheredReload(() => {
    getSectionBoard(workspace.id, sectionKey)
      .then(setData)
      .catch(() => undefined);
  });
  useWorkspaceEvents((event) => {
    if (changesAccess(event)) reloadBoard();
  });
  useLiveSection(workspace.id, sectionId, (event) => {
    if (event.type === 'reconnected' || (event.type === 'change' && event.actorId !== currentUser.id)) reloadBoard();
  });

  // The issue panel: `?issue=IT-142`. Only an issue of this section is opened.
  const panel = useIssuePanel((issueKey) => issueKey.split('-')[0] === sectionKey.toUpperCase());

  const openIssue = (issueId: string) => {
    const issue = data?.issues.find((i) => i.id === issueId);
    if (!data || !issue) return;
    panel.open(formatIssueId(data.section.key, issue.number));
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
    [workspace.id, sectionKey, setNotice],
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
  const [deletingIssue, setDeletingIssue] = useState<IssueListItem | null>(null);
  const isOwner = workspace.ownerId === currentUser.id;

  const confirmDeleteIssue = () => {
    if (!sectionId || !deletingIssue) return;
    const issue = deletingIssue;
    setDeleteBusy(true);
    deleteIssue(workspace.id, sectionId, issue.id)
      .then(() => {
        setData((prev) => (prev ? { ...prev, issues: prev.issues.filter((i) => i.id !== issue.id) } : prev));
      })
      .catch((error: unknown) => setNotice(getErrorMessage(error)))
      .finally(() => {
        setDeleteBusy(false);
        setDeletingIssue(null);
      });
  };

  /** Creates the issue in the column and shows it at the top; a failure is shown and rethrown so the card stays open. */
  const handleCreateIssue = useCallback(
    async (statusId: string, title: string) => {
      if (!sectionId) return;
      try {
        const created = await createIssue(workspace.id, sectionId, { statusId, title });
        setData((prev) => (prev ? { ...prev, issues: [created, ...prev.issues] } : prev));
      } catch (error) {
        setNotice(getErrorMessage(error));
        throw error;
      }
    },
    [workspace.id, sectionId, setNotice],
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
  }, [workspace.id, sectionId, data, theme, setNotice]);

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

  const statusIds = useMemo(() => (data?.statuses ?? []).map((status) => status.id), [data]);
  const hiddenStatuses = useHiddenStatuses(currentUser.id, sectionId ?? '', statusIds);
  // Hiding applies to the grouping by status only (board columns and table groups); other groupings show every issue.
  const statusesShown = useMemo(
    () => (data?.statuses ?? []).filter((status) => !hiddenStatuses.hiddenIds.has(status.id)),
    [data, hiddenStatuses.hiddenIds],
  );
  const statusesHidden = useMemo(
    () => (data?.statuses ?? []).filter((status) => hiddenStatuses.hiddenIds.has(status.id)),
    [data, hiddenStatuses.hiddenIds],
  );

  /** The board moves only the columns it shows: the hidden ones keep their places among the others. */
  const handleReorderShown = (shownOrder: string[]) => {
    const queue = [...shownOrder];
    handleReorderStatuses(
      (data?.statuses ?? []).map((status) =>
        hiddenStatuses.hiddenIds.has(status.id) ? status.id : (queue.shift() ?? status.id),
      ),
    );
  };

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
          {(hasPermission(permissions, PERMISSION.sectionSettingsEdit) ||
            hasPermission(permissions, PERMISSION.sectionAuditView)) && (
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
            dialogFilterCount={countDialogFilters(filters)}
            onOpenFilter={() => setFilterOpen(true)}
            view={view}
            onViewChange={setView}
            groupBy={groupBy}
            onGroupByChange={setGroupBy}
            hiddenStatuses={statusesHidden}
            onShowStatus={hiddenStatuses.show}
            onShowAllStatuses={hiddenStatuses.showAll}
          />
        </Box>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', mt: view === 'board' ? 3 : '13px', pb: view === 'board' ? '34px' : 3 }}>
        {view === 'board' && groupBy !== 'status' ? (
          <GroupedBoard
            section={section}
            statuses={data.statuses}
            categories={data.categories}
            members={data.members}
            issues={visibleIssues}
            groupBy={groupBy}
            onOpenIssue={openIssue}
          />
        ) : view === 'board' ? (
          <BoardView
            sectionKey={section.key}
            statuses={statusesShown}
            issues={visibleIssues}
            categoriesById={maps.categoriesById}
            usersById={maps.usersById}
            canMoveIssues={hasPermission(permissions, PERMISSION.issueMove)}
            canReorderStatuses={hasPermission(permissions, PERMISSION.statusesManage)}
            onMoveIssue={handleMoveIssue}
            onOpenIssue={openIssue}
            onReorderStatuses={handleReorderShown}
            canCreateIssues={hasPermission(permissions, PERMISSION.issueCreate)}
            canManageStatuses={hasPermission(permissions, PERMISSION.statusesManage)}
            onCreateIssue={handleCreateIssue}
            onAddStatus={handleAddStatus}
            onEditStatus={setEditingStatus}
            onDeleteStatus={setDeletingStatus}
            onHideStatus={(status) => hiddenStatuses.hide(status.id)}
            onDeleteIssue={isOwner ? setDeletingIssue : undefined}
          />
        ) : (
          <TableView
            section={section}
            statuses={groupBy === 'status' ? statusesShown : data.statuses}
            members={data.members}
            groupBy={groupBy}
            issues={visibleIssues}
            categoriesById={maps.categoriesById}
            usersById={maps.usersById}
            onOpenIssue={openIssue}
          />
        )}
      </Box>
      {panel.panelKey && (
        <IssuePanel open={panel.openKey !== null} issueKey={panel.panelKey} onClose={panel.close} onChanged={handleIssueChanged} />
      )}
      <SectionFilterDialog
        open={filterOpen}
        filters={filters}
        people={data.members}
        categories={data.categories}
        onApply={setFilters}
        onClose={() => setFilterOpen(false)}
      />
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
      <ConfirmDialog
        open={deletingIssue !== null}
        title="Delete issue"
        message={`Delete ${deletingIssue ? formatIssueId(sectionKey, deletingIssue.number) : ''} for good? ${DELETE_ISSUE_WARNING}`}
        confirmLabel="Delete"
        destructive
        busy={deleteBusy}
        onConfirm={confirmDeleteIssue}
        onClose={() => setDeletingIssue(null)}
      />
      {toast}
    </PageLayout>
  );
}
