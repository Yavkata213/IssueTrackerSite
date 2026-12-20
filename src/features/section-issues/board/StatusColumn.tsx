import AddIcon from '@mui/icons-material/Add';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { CountBadge, StatusDot } from '../../../components/common';
import { thinScrollbar } from '../../../theme';
import type { Status } from '../../../types';
import { NewIssueCard } from './NewIssueCard';
import { StatusMenu } from './StatusMenu';

export const COLUMN_WIDTH = 340;

export function DragHandleIcon() {
  return <DragIndicatorIcon sx={{ fontSize: 16, color: 'text.disabled' }} />;
}

interface StatusColumnProps {
  /** A status, or any group of the workspace-wide boards: only the name and the colour are shown. */
  status: Pick<Status, 'name' | 'color'>;
  count: number;
  canMoveLeft?: boolean;
  canMoveRight?: boolean;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  /** Creates an issue with this title in the column; without it (no `issue.create`) there is no + button. */
  onCreateIssue?: (title: string) => Promise<void>;
  /** Opens the name and colour dialog; without it (no `section.statuses.manage`) the menu has no managing entries. */
  onEdit?: () => void;
  onDelete?: () => void;
  /** Hides the column for this person; without it (and without the managing entries) there is no column menu. */
  onHide?: () => void;
  /** Replaces the grip in the header; the sortable wrapper passes the real drag handle. */
  dragHandle?: ReactNode;
  children: ReactNode;
}

/** One board column: header (grip, dot, name, count, add, menu) and a scrollable list of cards. */
export function StatusColumn({
  status,
  count,
  canMoveLeft = false,
  canMoveRight = false,
  onMoveLeft = () => undefined,
  onMoveRight = () => undefined,
  onCreateIssue,
  onEdit,
  onDelete,
  onHide,
  dragHandle,
  children,
}: StatusColumnProps) {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [adding, setAdding] = useState(false);
  const hasMenu = Boolean((onEdit && onDelete) || onHide);

  return (
    <Box
      sx={(theme) => ({
        width: COLUMN_WIDTH,
        flexShrink: 0,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 2,
        bgcolor: theme.palette.surface.column,
      })}
    >
      <Box sx={{ height: 46, flexShrink: 0, display: 'flex', alignItems: 'center', pl: '6px', pr: '7px', gap: '9px' }}>
        {dragHandle ?? <DragHandleIcon />}
        <StatusDot color={status.color} />
        <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
          {status.name}
        </Typography>
        <CountBadge count={count} sx={{ ml: '3px' }} />
        <Box sx={{ flex: 1 }} />
        <Box sx={{ display: 'flex' }}>
        {onCreateIssue && (
          <IconButton
            size="small"
            aria-label={`Add issue to ${status.name}`}
            onClick={() => setAdding(true)}
            sx={{ p: '1px' }}
          >
            <AddIcon />
          </IconButton>
        )}
        {hasMenu && (
          <IconButton
            size="small"
            aria-label={`${status.name} column menu`}
            aria-haspopup="menu"
            onClick={(event) => setMenuAnchor(event.currentTarget)}
            sx={{ p: '1px' }}
          >
            <MoreVertIcon />
          </IconButton>
        )}
        </Box>
      </Box>
      {hasMenu && (
        <StatusMenu
          anchorEl={menuAnchor}
          onClose={() => setMenuAnchor(null)}
          canMoveLeft={canMoveLeft}
          canMoveRight={canMoveRight}
          onMoveLeft={onMoveLeft}
          onMoveRight={onMoveRight}
          onEdit={onEdit}
          onDelete={onDelete}
          onHide={onHide}
        />
      )}
      <Box
        sx={[
          {
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            scrollbarGutter: 'stable',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            pt: '9px',
            pb: 1.5,
            pl: 1.5,
            pr: 1.5,
          },
          thinScrollbar,
        ]}
      >
        {adding && onCreateIssue && (
          <NewIssueCard onCreate={onCreateIssue} onDone={() => setAdding(false)} />
        )}
        {children}
      </Box>
    </Box>
  );
}
