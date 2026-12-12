import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AssigneeGroup,
  CategoryChips,
  CountBadge,
  DueDateLabel,
  PriorityChip,
  StatusDot,
} from '../../../components/common';
import { SCROLLBAR_SIZE, thinScrollbar } from '../../../theme';
import type { Category, IssueListItem, Section, Status, User } from '../../../types';
import { formatEffort } from '../../../utils/effort';
import { groupIssues } from '../../workspace-issues/groups';
import { formatIssueId } from '../filters';
import type { GroupBy } from '../IssueToolbar';

// ID | Title | Category | Priority | Assignee | Due date | Effort
const GRID_COLUMNS = '76px minmax(0, 1fr) 200px 140px 160px 240px 227px';
const ROW_PADDING_LEFT = 24;

interface TableViewProps {
  section: Section;
  statuses: Status[];
  /** People of the section: the groups when grouping by assignee. */
  members: User[];
  /** How the rows are grouped; null shows one group with everything. */
  groupBy: GroupBy;
  /** Issues to show (already filtered). */
  issues: IssueListItem[];
  categoriesById: Map<string, Category>;
  usersById: Map<string, User>;
  /** A click on a row opens the issue. */
  onOpenIssue: (issueId: string) => void;
}

function Empty() {
  return (
    <Box component="span" sx={{ color: 'text.disabled' }}>
      —
    </Box>
  );
}

function Row({ children, height, sx, onOpen, label }: { children: ReactNode; height: number; sx?: object; onOpen?: () => void; label?: string }) {
  return (
    <Box
      {...(onOpen && {
        role: 'button',
        tabIndex: 0,
        'aria-label': label,
        onClick: onOpen,
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onOpen();
          }
        },
      })}
      sx={{
        ...(onOpen && { cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' }, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 } }),
        display: 'grid',
        gridTemplateColumns: GRID_COLUMNS,
        alignItems: 'center',
        height,
        pl: `${ROW_PADDING_LEFT}px`,
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

/** Table view: issues in collapsible groups (status by default), sticky header, scrollable body. */
export function TableView({ section, statuses, members, groupBy, issues, categoriesById, usersById, onOpenIssue }: TableViewProps) {
  const sectionKey = section.key;
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const groups = useMemo(
    () => groupIssues(issues, groupBy, [section], members, statuses),
    [issues, groupBy, section, members, statuses],
  );

  const toggle = (groupId: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });

  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        overflow: 'hidden',
      }}
    >
      <Row height={40} sx={{ flexShrink: 0, pr: `${SCROLLBAR_SIZE}px`, borderBottom: 1, borderColor: 'divider' }}>
        {['ID', 'Title', 'Category', 'Priority', 'Assignee', 'Due date', 'Effort'].map((label) => (
          <Typography key={label} variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
            {label}
          </Typography>
        ))}
      </Row>
      <Box
        sx={[{ flex: 1, minHeight: 0, overflowY: 'auto', scrollbarGutter: 'stable' }, thinScrollbar]}
      >
        {groups.map((group) => {
          const groupRows = [...group.issues].sort((a, b) => a.boardPosition - b.boardPosition);
          const isCollapsed = collapsed.has(group.id);
          const Chevron = isCollapsed ? ChevronRightIcon : ExpandMoreIcon;

          return (
            <Box key={group.id}>
              <ButtonBase
                onClick={() => toggle(group.id)}
                aria-expanded={!isCollapsed}
                sx={(theme) => ({
                  width: '100%',
                  height: 40,
                  pl: '20px',
                  gap: 1.25,
                  justifyContent: 'flex-start',
                  bgcolor: theme.palette.surface.groupHeader,
                  borderBottom: 1,
                  borderColor: 'divider',
                })}
              >
                <Chevron sx={{ color: 'action.active' }} />
                {group.color && <StatusDot color={group.color} />}
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {group.title}
                </Typography>
                <CountBadge count={group.issues.length} />
              </ButtonBase>
              {!isCollapsed &&
                groupRows.map((issue) => (
                  <Row
                    key={issue.id}
                    height={52}
                    sx={{ borderBottom: 1, borderColor: 'divider' }}
                    onOpen={() => onOpenIssue(issue.id)}
                    label={`Open ${formatIssueId(sectionKey, issue.number)} ${issue.title}`}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {formatIssueId(sectionKey, issue.number)}
                    </Typography>
                    <Typography variant="body2" noWrap sx={{ pr: 2 }}>
                      {issue.title}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1 }}>
                      <CategoryChips density="row" categories={issue.categoryIds.flatMap((id) => categoriesById.get(id) ?? [])} />
                    </Box>
                    <Box>{issue.priority === 'NONE' ? <Empty /> : <PriorityChip priority={issue.priority} />}</Box>
                    <Box>
                      <AssigneeGroup
                        align="start"
                        assignees={issue.assigneeIds.flatMap((id) => usersById.get(id) ?? [])}
                      />
                    </Box>
                    <Typography variant="body2" component="div">
                      {issue.dueDate || issue.completedAt ? <DueDateLabel issue={issue} /> : <Empty />}
                    </Typography>
                    <Typography variant="body2" component="div">
                      {issue.effortHours !== null ? formatEffort(issue.effortHours) : <Empty />}
                    </Typography>
                  </Row>
                ))}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
