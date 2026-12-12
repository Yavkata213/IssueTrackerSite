import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../../app/workspaceContext';
import { listIssueAssignees } from '../../api';
import { LoadError } from '../../components/common';
import type { PresetFilters, PresetGroupBy, User } from '../../types';
import { IssuePanel } from '../issue/IssuePanel';
import { useIssuePanel } from '../issue/useIssuePanel';
import { isOnlyMe } from '../presets/presetSummary';
import { formatIssueId } from '../section-issues/filters';
import { FilterDialog } from './FilterDialog';
import { useWorkspaceIssues } from './useWorkspaceIssues';
import { WorkspaceBoard } from './WorkspaceBoard';
import { WorkspaceToolbar } from './WorkspaceToolbar';

interface WorkspaceIssuesViewProps {
  filters: PresetFilters;
  onFiltersChange: (filters: PresetFilters) => void;
  groupBy: PresetGroupBy | null;
  onGroupByChange: (groupBy: PresetGroupBy | null) => void;
  hideOnlyMine?: boolean;
  /** Buttons at the right end of the toolbar. */
  actions?: ReactNode;
}

/**
 * Toolbar, read-only board and issue panel of the workspace-wide pages (a preset, "Assigned to you"). The
 * page owns the filters; cards open the issue in the side panel (`?issue=IT-142`), where it can be edited.
 */
export function WorkspaceIssuesView({
  filters,
  onFiltersChange,
  groupBy,
  onGroupByChange,
  hideOnlyMine,
  actions,
}: WorkspaceIssuesViewProps) {
  const { workspace, currentUser, sections } = useWorkspace();
  const { data, error, reload, loadingMore, capped } = useWorkspaceIssues(workspace.id, filters);
  const [filterOpen, setFilterOpen] = useState(false);
  // The choices of the assignee filter, asked for each time the dialog opens (people get assigned all the time).
  const [assignees, setAssignees] = useState<User[] | undefined>(undefined);
  useEffect(() => {
    if (!filterOpen || hideOnlyMine) return;
    let cancelled = false;
    listIssueAssignees(workspace.id)
      .then((people) => {
        if (!cancelled) setAssignees(people);
      })
      .catch(() => {
        // The dialog then has no assignee choice; the rest of the filter still works.
      });
    return () => {
      cancelled = true;
    };
  }, [filterOpen, hideOnlyMine, workspace.id]);

  const panel = useIssuePanel();
  const openIssue = (issueId: string) => {
    const issue = data?.issues.find((candidate) => candidate.id === issueId);
    const section = data?.sections.find((candidate) => candidate.id === issue?.sectionId);
    if (!issue || !section) return;
    panel.open(formatIssueId(section.key, issue.number));
  };
  const handleIssueChanged = useCallback(() => reload(), [reload]);

  // A grouping by status only exists for one section: leaving that choice drops it.
  const changeFilters = (next: PresetFilters) => {
    if (groupBy === 'status' && next.sectionIds.length !== 1) onGroupByChange(null);
    onFiltersChange(next);
  };

  // "Only my issues" has its own chip, so choosing just yourself is not counted on the Filter button.
  const onlyMine = isOnlyMe(filters, currentUser.id);
  const hasAssigneeChoice = !hideOnlyMine && filters.assigneeIds.length > 0 && !onlyMine;
  const advancedCount =
    (filters.sectionIds.length > 0 ? 1 : 0) +
    (hasAssigneeChoice ? 1 : 0) +
    (filters.priorities.length > 0 ? 1 : 0) +
    (filters.includeDone ? 1 : 0);

  return (
    <>
      <Box sx={{ mt: '21px', flexShrink: 0 }}>
        <WorkspaceToolbar
          filters={filters}
          onFiltersChange={changeFilters}
          groupBy={groupBy}
          onGroupByChange={onGroupByChange}
          currentUserId={currentUser.id}
          hideOnlyMine={hideOnlyMine}
          advancedCount={advancedCount}
          onOpenFilter={() => setFilterOpen(true)}
          actions={actions}
        />
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', mt: 3, pb: '34px' }}>
        {error && !data ? (
          <LoadError message={error} onRetry={reload} />
        ) : (
          data && (
            <>
              {error && (
                <Typography color="error" variant="body2" sx={{ mb: 1 }}>
                  {error}
                </Typography>
              )}
              {(loadingMore || capped) && (
                <Typography color={capped ? 'warning.main' : 'text.secondary'} variant="body2" sx={{ mb: 1 }}>
                  {capped
                    ? 'Only the first 50,000 issues are shown. Narrow the filters to see the rest.'
                    : 'Loading more issues…'}
                </Typography>
              )}
              <WorkspaceBoard data={data} groupBy={groupBy} onOpenIssue={openIssue} />
            </>
          )
        )}
      </Box>
      {panel.panelKey && (
        <IssuePanel open={panel.openKey !== null} issueKey={panel.panelKey} onClose={panel.close} onChanged={handleIssueChanged} />
      )}
      <FilterDialog
        open={filterOpen}
        filters={filters}
        sections={sections}
        assignees={hideOnlyMine ? undefined : assignees}
        onApply={changeFilters}
        onClose={() => setFilterOpen(false)}
      />
    </>
  );
}
