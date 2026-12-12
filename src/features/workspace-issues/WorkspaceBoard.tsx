import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useMemo } from 'react';
import { thinScrollbar } from '../../theme';
import type { PresetGroupBy, WorkspaceIssues } from '../../types';
import { IssueCard } from '../section-issues/board/IssueCard';
import { StatusColumn } from '../section-issues/board/StatusColumn';
import { formatIssueId } from '../section-issues/filters';
import { groupIssues } from './groups';

interface WorkspaceBoardProps {
  data: WorkspaceIssues;
  groupBy: PresetGroupBy | null;
  /** A click on a card opens the issue: cards of this board are never dragged, moved or created. */
  onOpenIssue: (issueId: string) => void;
}

/** Read-only board of issues from several sections: the same cards and columns as a section board. */
export function WorkspaceBoard({ data, groupBy, onOpenIssue }: WorkspaceBoardProps) {
  const lookups = useMemo(
    () => ({
      sections: new Map(data.sections.map((section) => [section.id, section])),
      categories: new Map(data.categories.map((category) => [category.id, category])),
      users: new Map(data.members.map((user) => [user.id, user])),
    }),
    [data],
  );
  const groups = useMemo(
    () => groupIssues(data.issues, groupBy, data.sections, data.members, data.statuses),
    [data, groupBy],
  );

  return (
    <Box
      sx={[
        { flex: 1, minHeight: 0, display: 'flex', gap: 2, overflowX: 'auto', overflowY: 'hidden', pb: '7px' },
        thinScrollbar,
      ]}
    >
      {groups.map((group) => (
        <StatusColumn
          key={group.id}
          status={{ name: group.title, color: group.color }}
          count={group.issues.length}
          dragHandle={<Box sx={{ width: 16, height: 16, flexShrink: 0 }} />}
        >
          {group.issues.map((issue) => {
            const section = lookups.sections.get(issue.sectionId);
            if (!section) return null;
            return (
              <Box
                key={issue.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenIssue(issue.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') onOpenIssue(issue.id);
                }}
                sx={{
                  flexShrink: 0,
                  cursor: 'pointer',
                  outline: 'none',
                  '&:focus-visible > div': { outline: '2px solid', outlineColor: 'primary.main' },
                }}
              >
                <IssueCard
                  issue={issue}
                  issueKey={formatIssueId(section.key, issue.number)}
                  section={section}
                  // Categories switched off with "Show on board cards" (section settings) stay off the cards.
                  categories={issue.categoryIds.flatMap((id) => {
                    const category = lookups.categories.get(id);
                    return category?.showOnCards ? [category] : [];
                  })}
                  assignees={issue.assigneeIds.flatMap((id) => lookups.users.get(id) ?? [])}
                />
              </Box>
            );
          })}
        </StatusColumn>
      ))}
      {groups.length === 0 && (
        <Typography color="text.secondary" sx={{ p: 1 }}>
          Nothing to show.
        </Typography>
      )}
    </Box>
  );
}
