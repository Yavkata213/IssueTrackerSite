import AccessTimeIcon from '@mui/icons-material/AccessTime';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import {
  AssigneeGroup,
  CategoryChips,
  DueDateLabel,
  PriorityChip,
  SectionIcon,
} from '../../../components/common';
import type { Category, IssueListItem, Section, User } from '../../../types';
import { formatEffort } from '../../../utils/effort';

interface IssueCardProps {
  issue: IssueListItem;
  /** Display id, e.g. `IT-148`. */
  issueKey: string;
  categories: Category[];
  assignees: User[];
  /** Boards that mix sections show the section's icon in front of the id. */
  section?: Pick<Section, 'icon' | 'name'>;
  /** Given only to the workspace owner: adds a menu with "Delete issue". */
  onDelete?: () => void;
}

/** Presentational issue card of the board. Dragging is added by `SortableIssueCard`. */
export function IssueCard({ issue, issueKey, categories, assignees, section, onDelete }: IssueCardProps) {
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  // The card opens the issue on a click and starts a drag on a press: the menu must do neither.
  const keepOff = { onPointerDown: (event: { stopPropagation: () => void }) => event.stopPropagation() };
  return (
    <Box
      sx={{
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        overflow: 'hidden',
      }}
    >
      <Box sx={{ px: '14px', pt: '12px' }}>
        <Box sx={{ height: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'text.secondary' }}>
            {section && <SectionIcon name={section.icon} titleAccess={section.name} sx={{ fontSize: 14 }} />}
            <Typography variant="caption" color="text.secondary">
              {issueKey}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
            <PriorityChip priority={issue.priority} showIcon />
            {onDelete && (
              <>
                <IconButton
                  size="small"
                  aria-label={`Actions for ${issueKey}`}
                  aria-haspopup="menu"
                  {...keepOff}
                  onClick={(event) => {
                    event.stopPropagation();
                    setMenu(event.currentTarget);
                  }}
                  sx={{ p: '2px' }}
                >
                  <MoreHorizIcon sx={{ fontSize: 18 }} />
                </IconButton>
                <Menu
                  anchorEl={menu}
                  open={menu !== null}
                  onClose={() => setMenu(null)}
                  onClick={(event) => event.stopPropagation()}
                  {...keepOff}
                >
                  <MenuItem
                    sx={{ color: 'error.main' }}
                    onClick={() => {
                      setMenu(null);
                      onDelete();
                    }}
                  >
                    Delete issue
                  </MenuItem>
                </Menu>
              </>
            )}
          </Box>
        </Box>
        <Typography variant="body2" sx={{ mt: 1, pr: '54px', lineHeight: '18px', overflowWrap: 'anywhere' }}>
          {issue.title}
        </Typography>
        <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <CategoryChips categories={categories} />
          {issue.effortHours !== null && (
            <Chip
              size="small"
              variant="outlined"
              icon={<AccessTimeIcon sx={{ fontSize: '12px !important' }} />}
              label={formatEffort(issue.effortHours)}
              sx={{
                height: 22,
                borderRadius: '11px',
                fontSize: 12,
                borderColor: 'surface.fieldBorder',
                '& .MuiChip-label': { pl: '6px', pr: '12px' },
                '& .MuiChip-icon': { ml: '10px', mr: 0 },
              }}
            />
          )}
        </Box>
      </Box>
      <Box
        sx={{
          mt: '12px',
          height: 28,
          px: '14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: 1,
          borderColor: 'divider',
          fontSize: 12,
        }}
      >
        <DueDateLabel issue={issue} showIcon />
        <Box sx={{ ml: 'auto' }}>
          <AssigneeGroup assignees={assignees} />
        </Box>
      </Box>
    </Box>
  );
}
