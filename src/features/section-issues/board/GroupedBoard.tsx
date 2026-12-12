import { useMemo } from 'react';
import type { Category, IssueListItem, PresetGroupBy, Section, Status, User, WorkspaceIssues } from '../../../types';
import { WorkspaceBoard } from '../../workspace-issues/WorkspaceBoard';

interface GroupedBoardProps {
  section: Section;
  statuses: Status[];
  categories: Category[];
  members: User[];
  issues: IssueListItem[];
  /** Any grouping except status (that one is the editable board) and "Section"; null is one column. */
  groupBy: Exclude<PresetGroupBy, 'section'> | null;
  onOpenIssue: (issueId: string) => void;
}

/**
 * The board of a section grouped by something other than status: the read-only board of presets, with the one
 * section as its data. Cards open on click; they cannot be dragged, because the columns are not statuses.
 */
export function GroupedBoard({ section, statuses, categories, members, issues, groupBy, onOpenIssue }: GroupedBoardProps) {
  const data: WorkspaceIssues = useMemo(
    () => ({ sections: [section], statuses, categories, members, issues, nextAfter: null }),
    [section, statuses, categories, members, issues],
  );
  return <WorkspaceBoard data={data} groupBy={groupBy} onOpenIssue={onOpenIssue} />;
}
